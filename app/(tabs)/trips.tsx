import React, { useEffect, useState, useRef } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    Alert,
    useColorScheme,
    Modal,
    ScrollView,
    ActivityIndicator,
    Keyboard,
} from "react-native";
import { Linking } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import { Colors } from "@/constants/theme";
import { fetchChargingStations } from "@/services/chargingStationService";
import { fetchYelpBusinesses } from "@/services/yelp";
import { fetchRoute, Place, searchPlaces } from "@/services/directions";
import { fetchStationsAlongRoute } from "@/services/routeCharging";
import { apiErrorMessage } from "@/services/apiClient";
import { saveUserRoute } from "@/services/routePlannerLogger";
import { auth } from "@/firebase/firebaseConfig";
import { useRouter } from "expo-router";
import { fetchGreenbookBusinessesNearPoints, fetchNearbyGreenbookBusinesses } from "@/services/greenbookBusinesses";
import { MapLegend, MapMarkerVisual } from "@/components/MapMarker";

export default function TripsScreen() {
    const themeMode = useColorScheme() ?? "light";
    const theme = Colors[themeMode];

    const mapRef = useRef<MapView>(null);
    const router = useRouter();

    // Inputs
    const [start, setStart] = useState("");
    const [end, setEnd] = useState("");
    const [activeInput, setActiveInput] = useState<"start"|"end"|null>(null);
    const [suggestions, setSuggestions] = useState<Place[]>([]);
    const [suggestionsLoading, setSuggestionsLoading] = useState(false);

    // Route
    const [routeCoords, setRouteCoords] = useState<any[]>([]);
    const [routePlanned, setRoutePlanned] = useState(false);

    // Waypoints
    const [waypoints, setWaypoints] = useState<any[]>([]);
    const [selectedForWaypoint, setSelectedForWaypoint] = useState<
        Record<string, { chargerSelected: boolean; businessSelected: boolean }>
    >({});

    // Data

    const [businessMap, setBusinessMap] = useState<
        Record<string, { businesses: any[]; chargers: any[] }>
    >({});

    // Modals
    const [selectedBusiness, setSelectedBusiness] = useState<any | null>(null);
    const [selectedKey, setSelectedKey] = useState<string | null>(null);

    const [loading, setLoading] = useState(false);

    useEffect(()=>{const query=activeInput==="start"?start:activeInput==="end"?end:"";if(!activeInput||query.trim().length<2){setSuggestions([]);return;}let active=true;const timer=setTimeout(async()=>{try{setSuggestionsLoading(true);const result=await searchPlaces(query);if(active)setSuggestions(result);}catch(e){console.warn(e);}finally{if(active)setSuggestionsLoading(false);}},320);return()=>{active=false;clearTimeout(timer);};},[activeInput,start,end]);
    const selectPlace=(place:Place)=>{if(activeInput==="start")setStart(place.label);else setEnd(place.label);setSuggestions([]);setActiveInput(null);Keyboard.dismiss();};

    /** Normalize keys */
    const keyFromLatLon = (lat: number, lon: number) =>
        `${lat.toFixed(5)},${lon.toFixed(5)}`;

    /** ───────────────────────────────────────
     *   route
     *  ─────────────────────────────────────── */
    const planRoute = async () => {
        try {
            if (!start.trim() || !end.trim()) {
                Alert.alert("Error", "Please enter both start and end addresses");
                return;
            }

            setLoading(true);

            const route = await fetchRoute(start, end);
            const decoded = route.polyline;

            setRouteCoords(decoded);
            setRoutePlanned(true);
            setWaypoints((prev) => (prev.length === 0 ? prev : prev));
            const anchors = [decoded[0], decoded[Math.floor(decoded.length / 2)], decoded[decoded.length - 1]];
            const [stationsResult, businessesResult] = await Promise.allSettled([
                fetchStationsAlongRoute(decoded, 6),
                fetchGreenbookBusinessesNearPoints(anchors, 10),
            ]);
            const stations = stationsResult.status === "fulfilled" ? stationsResult.value : [];
            const businesses = businessesResult.status === "fulfilled" ? businessesResult.value : [];
            setBusinessMap({route:{
                businesses,
                chargers:stations.slice(0, 100).map(c=>({id:`charger-${c.id}`,name:c.title,isCharger:true,coordinates:{latitude:c.latitude,longitude:c.longitude},location:{address1:c.addressLine1??"Charging Station"},speedCategory:c.speedCategory,operator:c.operator??"Unknown"})),
            }});
            if (stationsResult.status === "rejected" || businessesResult.status === "rejected") {
                console.warn("A route recommendation provider was unavailable", {
                    chargers: stationsResult.status,
                    greenbook: businessesResult.status,
                });
            }
        } catch (err) {
            console.error(err);
            Alert.alert("Could not generate route", apiErrorMessage(err, "Check the addresses and try again."));
        } finally {
            setLoading(false);
        }
    };

    function extractCity(text: string): string {
        if (!text) return "Unknown";

        // Split by comma → get city if they typed "Atlanta, GA"
        const parts = text.split(",").map(s => s.trim());
        if (parts.length > 1) return parts[0];

        // Otherwise return first word chunk: "Atlanta" from "Atlanta"
        return text.trim();
    }

    async function generateTripName(start: string, end: string, userId: string) {
        const base = `${extractCity(start)}_${extractCity(end)}`;
        return base;
    }

    const openInGoogleMaps = () => {
        if (!start || !end) return;

        const chargerStops = Object.entries(businessMap)
            .filter(([key]) => key !== "route")
            .flatMap(([, entry]) => entry.chargers.slice(0, 1))
            .map(charger => `${charger.coordinates.latitude},${charger.coordinates.longitude}`);
        const waypointParam = chargerStops.length
            ? `&waypoints=${encodeURIComponent(chargerStops.join("|"))}`
            : "";

        const url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
            start
        )}&destination=${encodeURIComponent(end)}${waypointParam}&travelmode=driving`;

        Linking.openURL(url);
    };

    /** ───────────────────────────────────────
     *   fetch buisnesses
     *  ─────────────────────────────────────── */
    const finalizeChoices = async () => {
        if (waypoints.length === 0) {
            Alert.alert(
                "Choose a charging stop",
                "Tap a blue charging-station marker, review its details, and select it first."
            );
            return;
        }

        setLoading(true);

        const newMap: Record<string, { businesses: any[]; chargers: any[] }> = {
            ...(businessMap.route ? { route: businessMap.route } : {}),
        };
        const newSelectionState: Record<string, { chargerSelected: boolean; businessSelected: boolean }> = {};

        try {
            for (let i = 0; i < waypoints.length; i++) {
                const wp = waypoints[i];
                const key = wp.key;

                // 1️⃣ Fetch businesses
                const [greenbookResult, yelpResult] = await Promise.allSettled([
                    fetchNearbyGreenbookBusinesses(wp.latitude, wp.longitude, 10),
                    fetchYelpBusinesses({
                        latitude: wp.latitude,
                        longitude: wp.longitude,
                        radiusMeters: 16000,
                        limit: 25,
                        filterBlackOwned: true,
                        filterWomenOwned: true,
                        filterLandmarks: true,
                    }),
                ]);
                const greenbookBusinesses = greenbookResult.status === "fulfilled" ? greenbookResult.value : [];
                const yelpBusinesses = yelpResult.status === "fulfilled" ? yelpResult.value : [];
                const existingBusinesses = businessMap[key]?.businesses ?? [];
                const suggestions = [...new Map(
                    [...greenbookBusinesses, ...yelpBusinesses].map(business => [business.id, business]),
                ).values()];
                const businesses = existingBusinesses.length ? existingBusinesses : suggestions;

                // Keep a charger selected from the route. Manual map
                // waypoints still receive nearby charger suggestions.
                const existingChargers = businessMap[key]?.chargers ?? [];
                let normalizedChargers = existingChargers;
                if (normalizedChargers.length === 0) {
                    try {
                        const chargers = await fetchChargingStations(wp.latitude, wp.longitude, 5);
                        normalizedChargers = chargers.map(c => ({
                            id: `charger-${c.id}`,
                            name: c.title,
                            isCharger: true,
                            coordinates: { latitude: c.latitude, longitude: c.longitude },
                            location: { address1: c.addressLine1 ?? "Charging Station" },
                            speedCategory: c.speedCategory,
                            operator: c.operator ?? "Unknown",
                        }));
                    } catch (chargerError) {
                        console.warn("Nearby chargers unavailable; keeping business suggestions", chargerError);
                    }
                }

                // Build map entry
                newMap[key] = {
                    businesses,
                    chargers: normalizedChargers,
                };

                // Initialize selection flags (CHARGER FIRST!)
                newSelectionState[key] = {
                    chargerSelected: existingChargers.length > 0,
                    businessSelected: existingBusinesses.length > 0,
                };
            }

            // ❗ Only update state once (correct)
            setBusinessMap(newMap);
            setSelectedForWaypoint(newSelectionState);

        } catch (err) {
            console.error(err);
            Alert.alert("Places unavailable", apiErrorMessage(err, "Could not load businesses or chargers."));
        } finally {
            setLoading(false);
        }
    };


    // A charger is the only required stop. Nearby places remain optional.
    const allSelected = Object.values(selectedForWaypoint).some(v => v.chargerSelected);

    const handleSelectBusiness = () => {
        if (!selectedKey || !selectedBusiness) return;

        const isCharger = selectedBusiness.isCharger === true;

        // Chargers discovered along the route are not attached to a manual
        // waypoint yet. Selecting one turns it into a saved trip stop.
        if (selectedKey === "route" && isCharger) {
            const waypointKey = `route-stop-${selectedBusiness.id}`;
            const coordinate = selectedBusiness.coordinates;

            setWaypoints(prev => prev.some(wp => wp.key === waypointKey)
                ? prev
                : [...prev, { ...coordinate, key: waypointKey }]);
            setBusinessMap(prev => ({
                ...prev,
                [waypointKey]: { businesses: [], chargers: [selectedBusiness] },
            }));
            setSelectedForWaypoint(prev => ({
                ...prev,
                [waypointKey]: { chargerSelected: true, businessSelected: false },
            }));
            setSelectedBusiness(null);
            setSelectedKey(null);
            return;
        }

        if (selectedKey === "route" && !isCharger) {
            const waypointKey = `route-business-${selectedBusiness.id}`;
            const coordinate = selectedBusiness.coordinates;
            setWaypoints(prev => prev.some(wp => wp.key === waypointKey)
                ? prev
                : [...prev, { ...coordinate, key: waypointKey }]);
            setBusinessMap(prev => ({
                ...prev,
                [waypointKey]: { businesses: [selectedBusiness], chargers: [] },
            }));
            setSelectedForWaypoint(prev => ({
                ...prev,
                [waypointKey]: { chargerSelected: false, businessSelected: true },
            }));
            setSelectedBusiness(null);
            setSelectedKey(null);
            return;
        }

        // Update businessMap entry (keep structure correct)
        setBusinessMap(prev => {
            const wp = prev[selectedKey];

            return {
                ...prev,
                [selectedKey]: {
                    ...wp,
                    businesses: isCharger ? wp.businesses : [selectedBusiness], // only business updates here
                    chargers: isCharger ? [selectedBusiness] : wp.chargers,     // only charger updates here
                },
            };
        });

        // Update selection state (charger first, then business)
        setSelectedForWaypoint(prev => {
            const wpState = prev[selectedKey];

            return {
                ...prev,
                [selectedKey]: {
                    chargerSelected: isCharger ? true : wpState.chargerSelected,
                    businessSelected: !isCharger ? true : wpState.businessSelected,
                },
            };
        });

        // Close modal
        setSelectedBusiness(null);
        setSelectedKey(null);
    };


    /** ───────────────────────────────────────
     *   zoom
     *  ─────────────────────────────────────── */
    const zoomIn = async () => {
        if (!mapRef.current) return;
        const cam = await mapRef.current.getCamera();
        mapRef.current.animateCamera({ ...cam, zoom: (cam.zoom ?? 10) + 1 });
    };

    const zoomOut = async () => {
        if (!mapRef.current) return;
        const cam = await mapRef.current.getCamera();
        mapRef.current.animateCamera({ ...cam, zoom: Math.max((cam.zoom ?? 10) - 1, 3) });
    };

    const recenter = () => {
        if (!routeCoords.length || !mapRef.current) return;
        const mid = routeCoords[Math.floor(routeCoords.length / 2)];
        mapRef.current.animateToRegion({
            latitude: mid.latitude,
            longitude: mid.longitude,
            latitudeDelta: 0.15,
            longitudeDelta: 0.15,
        });
    };

    useEffect(() => {
        if (routeCoords.length < 2 || !mapRef.current) return;
        const timer = setTimeout(() => {
            mapRef.current?.fitToCoordinates(routeCoords, {
                edgePadding: { top: 230, right: 45, bottom: 100, left: 45 },
                animated: true,
            });
        }, 150);
        return () => clearTimeout(timer);
    }, [routeCoords]);

    return (
        <View style={styles.container}>
            <MapView
                ref={mapRef}
                provider={PROVIDER_GOOGLE}
                style={styles.map}
                userInterfaceStyle={themeMode}
                initialRegion={{
                    latitude: 33.78,
                    longitude: -84.39,
                    latitudeDelta: 0.5,
                    longitudeDelta: 0.5,
                }}
                onPress={(e) => {
                    if (!routePlanned) return;

                    const { latitude, longitude } = e.nativeEvent.coordinate;
                    const index = waypoints.length;

                    setWaypoints(prev => [...prev, { latitude, longitude, key: String(index) }]);
                }}
            >
                {/* ROUTE */}
                {routeCoords.length > 0 && (
                    <>
                        <Polyline
                            coordinates={routeCoords}
                            strokeColor="#146C43"
                            strokeWidth={6}
                            zIndex={5}
                        />
                        <Marker
                            tracksViewChanges={false}
                            coordinate={routeCoords[0]}
                            title="Start"
                            anchor={{ x: 0.5, y: 1 }}
                            stopPropagation
                        ><MapMarkerVisual kind="start" /></Marker>
                        <Marker
                            tracksViewChanges={false}
                            coordinate={routeCoords[routeCoords.length - 1]}
                            title="Destination"
                            anchor={{ x: 0.5, y: 1 }}
                            stopPropagation
                        ><MapMarkerVisual kind="destination" /></Marker>
                    </>
                )}

                {/* WAYPOINTS */}
                {waypoints.filter(wp => !wp.key.startsWith("route-stop-") && !wp.key.startsWith("route-business-")).map((wp, i) => (
                    <Marker tracksViewChanges={false} key={`wp-${i}`} coordinate={wp} anchor={{ x: 0.5, y: 1 }}>
                        <MapMarkerVisual kind="stop" />
                    </Marker>
                ))}

                {/* BUSINESS MARKERS */}
                {/* BUSINESS + CHARGER MARKERS */}
                {waypoints.map((wp, i) => {
                    const key = wp.key;
                    const entry = businessMap[key];
                    if (!entry) return null;

                    const wpState = selectedForWaypoint[key] ?? {
                        chargerSelected: false,
                        businessSelected: false,
                    };

                    return (
                        <React.Fragment key={key}>

                            {/* CHARGER MARKERS (blue) */}
                            {entry.chargers.slice(0, 10).map((chg, idx) => (
                                <Marker
                                    tracksViewChanges={false}
                                    key={`charger-${key}-${chg.id}-${idx}`}
                                    coordinate={{
                                        latitude: chg.coordinates.latitude,
                                        longitude: chg.coordinates.longitude,
                                    }}
                                    opacity={wpState.chargerSelected ? 0.4 : 1}
                                    anchor={{ x: 0.5, y: 1 }}
                                    onPress={() => {
                                        if (!wpState.chargerSelected) {
                                            setSelectedBusiness(chg);
                                            setSelectedKey(key);
                                        }
                                    }}
                                ><MapMarkerVisual kind="charger" selected={wpState.chargerSelected} /></Marker>
                            ))}

                            {/* BUSINESS MARKERS (purple) */}
                            {entry.businesses.map((biz, idx) => (
                                <Marker
                                    tracksViewChanges={false}
                                    key={`biz-${key}-${biz.id}-${idx}`}
                                    coordinate={{
                                        latitude: biz.coordinates.latitude,
                                        longitude: biz.coordinates.longitude,
                                    }}
                                    opacity={wpState.chargerSelected ? 1 : 0.25}
                                    anchor={{ x: 0.5, y: 1 }}
                                    onPress={() => {
                                        if (wpState.chargerSelected && !wpState.businessSelected) {
                                            setSelectedBusiness(biz);
                                            setSelectedKey(key);
                                        }
                                    }}
                                ><MapMarkerVisual kind="place" selected={wpState.businessSelected} /></Marker>
                            ))}

                        </React.Fragment>
                    );
                })}
                {(businessMap.route?.chargers??[]).map((chg,idx)=>{const selected=waypoints.some(wp=>wp.key===`route-stop-${chg.id}`);return <Marker tracksViewChanges={false} key={`route-${chg.id}-${idx}`} coordinate={chg.coordinates} title={chg.name} description={chg.location?.address1} anchor={{x:.5,y:1}} stopPropagation onPress={()=>{setSelectedBusiness(chg);setSelectedKey("route");}}><MapMarkerVisual kind="charger" selected={selected}/></Marker>;})}
                {(businessMap.route?.businesses??[]).map((biz,idx)=>{const selected=waypoints.some(wp=>wp.key===`route-business-${biz.id}`);return <Marker tracksViewChanges={false} key={`route-business-${biz.id}-${idx}`} coordinate={biz.coordinates} title={biz.name} description={biz.location?.address1} anchor={{x:.5,y:1}} stopPropagation onPress={()=>{setSelectedBusiness(biz);setSelectedKey("route");}}><MapMarkerVisual kind="place" selected={selected}/></Marker>;})}






            </MapView>

            {routePlanned && <View style={styles.mapLegend}><MapLegend /></View>}

            {/* TOP PANEL */}
            <View style={[styles.overlay, { backgroundColor: theme.surface }]}>
                <Text style={[styles.title, { color: theme.onBackground }]}>Plan a Trip</Text>

                <TextInput
                    style={[styles.input, { backgroundColor: theme.surfaceContainerHigh }]}
                    placeholder="Start Address"
                    value={start}
                    onChangeText={setStart}
                    onFocus={()=>setActiveInput("start")}
                />
                <TextInput
                    style={[styles.input, { backgroundColor: theme.surfaceContainerHigh }]}
                    placeholder="End Address"
                    value={end}
                    onChangeText={setEnd}
                    onFocus={()=>setActiveInput("end")}
                />
                {activeInput&&(suggestionsLoading||suggestions.length>0)&&<View style={styles.suggestionsBox}>{suggestionsLoading&&<ActivityIndicator size="small" />}{suggestions.map(item=><TouchableOpacity key={item.id} style={styles.suggestionRow} onPress={()=>selectPlace(item)}><Text style={styles.suggestionText}>{item.label}</Text></TouchableOpacity>)}</View>}

                {!routePlanned ? (
                    <TouchableOpacity style={[styles.button, { backgroundColor: theme.primary }]} onPress={planRoute}>
                        <Text style={[styles.buttonText, { color: theme.onPrimary }]}>
                            {loading ? "Loading..." : "Plan Route"}
                        </Text>
                    </TouchableOpacity>
                ) : (
                    <View style={styles.twoButtonRow}>
                        <TouchableOpacity style={styles.refreshBtn}
                            onPress={() => {
                                setRouteCoords([]);
                                setRoutePlanned(false);
                                setWaypoints([]);
                                setBusinessMap({});
                                setSelectedBusiness(null);
                                setSelectedKey(null);
                                setSelectedForWaypoint({});
                                setStart("");
                                setEnd("");
                            }}
                        >
                            <Text style={styles.refreshBtnText}>⟳</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.finalizeBtn, { backgroundColor: theme.primary }]}
                            onPress={async () => {
                                if (!allSelected) {
                                    finalizeChoices();
                                } else {
                                    const userId = auth.currentUser?.uid ?? "unknown";




                                    const tripName = await generateTripName(start, end, userId);


                                    const now = new Date();
                                    const tripId = `${tripName}_${now.getFullYear()}-${String(
                                        now.getMonth() + 1
                                    ).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}_${String(
                                        now.getHours()
                                    ).padStart(2, "0")}-${String(now.getMinutes()).padStart(
                                        2,
                                        "0"
                                    )}-${String(now.getSeconds()).padStart(2, "0")}`;

                                    // BUILD SELECTED BUSINESS LIST (Yelp only)
                                    const selectedBusinesses: any[] = [];
                                    const selectedChargers: any[] = [];
                                    const yelpIds: string[] = [];

                                    Object.entries(businessMap).forEach(([key, { businesses, chargers }]) => {
                                        // The route entry contains every suggestion. Only
                                        // waypoint entries represent stops selected by the user.
                                        if (key === "route") return;

                                        // If user selected a BUSINESS (not a charger)
                                        if (businesses.length > 0) {
                                            const b = businesses[0];

                                            selectedBusinesses.push({
                                                id: b.id,
                                                name: b.name,
                                                lat: b.coordinates.latitude,
                                                long: b.coordinates.longitude,
                                                address: b.location.address1 ?? null,
                                                isCharger: false,  // ⭐ FORCE CORRECT
                                            });

                                            // Only treat real Yelp IDs as Yelp IDs
                                            if (typeof b.id === "string" && b.id.length < 80 && !b.id.startsWith("charger-")) {
                                                yelpIds.push(b.id);
                                            }
                                        }

                                        // If user selected a CHARGER
                                        if (chargers.length > 0) {
                                            const c = chargers[0];

                                            selectedChargers.push({
                                                id: c.id,
                                                name: c.name,
                                                lat: c.coordinates.latitude,
                                                long: c.coordinates.longitude,
                                                address: c.location.address1 ?? "Charging Station",
                                                speedCategory: c.speedCategory,
                                                operator: c.operator,
                                                isCharger: true,
                                            });
                                        }
                                    });



                                    const saved = await saveUserRoute({
                                        userId,
                                        tripId,
                                        startLat: routeCoords[0]?.latitude ?? 0,
                                        startLong: routeCoords[0]?.longitude ?? 0,
                                        endLat: routeCoords[routeCoords.length - 1]?.latitude ?? 0,
                                        endLong: routeCoords[routeCoords.length - 1]?.longitude ?? 0,
                                        nameTrip: tripName,
                                        savedLocationsYelp: yelpIds,
                                        routeCoords,
                                        waypoints,
                                        selectedBusinesses,
                                        selectedChargers,
                                    });



                                    if (saved) {
                                        Alert.alert("Success", `Trip saved as "${tripName}"`);
                                    } else {
                                        Alert.alert("Trip not saved", "Firestore rejected the save. Check the Expo terminal for details.");
                                    }

                                }
                            }}
                        >
                            <Text style={[styles.buttonText, { color: theme.onPrimary }]}>
                                {loading
                                    ? "Loading..."
                                    : allSelected
                                        ? "Save Trip"
                                        : waypoints.length === 0
                                            ? "Select a Charger"
                                            : "Find Nearby Places"}
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}
            </View>

            {/* ZOOM CONTROLS */}
            <View style={styles.zoomControls}>
                <TouchableOpacity style={styles.zoomButton} onPress={zoomIn}>
                    <Text style={styles.zoomButtonText}>+</Text>
                </TouchableOpacity>
                <View style={styles.zoomDivider} />
                <TouchableOpacity style={styles.zoomButton} onPress={zoomOut}>
                    <Text style={styles.zoomButtonText}>−</Text>
                </TouchableOpacity>
            </View>

            {/* RECENTER */}
            <TouchableOpacity style={styles.recenterButton} onPress={recenter}>
                <Text style={styles.recenterButtonText}>📍</Text>
            </TouchableOpacity>

            {routePlanned && (
                <TouchableOpacity
                    style={styles.googleMapsButton}
                    onPress={openInGoogleMaps}
                >
                    <Text style={styles.googleMapsIcon}>🗺️</Text>
                </TouchableOpacity>
            )}

            {/* SAVED TRIPS BOOKMARK BUTTON */}
            <TouchableOpacity
                style={styles.bookmarkButton}
                onPress={() => {
                    router.push("/saved_trips");
                }}
            >
                <Text style={styles.bookmarkIcon}>🔖</Text>
            </TouchableOpacity>

            {/* BUSINESS MODAL */}
            <Modal visible={!!selectedBusiness} transparent animationType="slide">
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <ScrollView>
                            <View style={styles.modalHeader}>
                                <Text style={styles.modalTitle}>{selectedBusiness?.name}</Text>

                                <TouchableOpacity
                                    onPress={() => {
                                        setSelectedBusiness(null);
                                        setSelectedKey(null);
                                    }}
                                    style={styles.closeButton}
                                >
                                    <Text style={styles.closeButtonText}>✕</Text>
                                </TouchableOpacity>
                            </View>

                            {/* Show charger info OR business info */}
                            {selectedBusiness && (
                                <View style={styles.modalBody}>

                                    {/* Charger or Business Info */}
                                    {selectedBusiness.isCharger ? (
                                        <>
                                            <Text style={styles.detailLabel}>Charger Type</Text>
                                            <Text style={styles.detailValue}>
                                                {selectedBusiness.speedCategory ?? "Unknown"}
                                            </Text>

                                            <Text style={styles.detailLabel}>Operator</Text>
                                            <Text style={styles.detailValue}>
                                                {selectedBusiness.operator ?? "Unknown"}
                                            </Text>
                                        </>
                                    ) : (
                                        <>
                                            <Text style={styles.detailLabel}>Rating</Text>
                                            <Text style={styles.detailValue}>
                                                {selectedBusiness?.rating
                                                    ? `⭐ ${selectedBusiness.rating}`
                                                    : "Unrated"}
                                            </Text>
                                        </>
                                    )}

                                    <Text style={styles.detailLabel}>Address</Text>
                                    <Text style={styles.detailValue}>
                                        {selectedBusiness?.location?.address1 ?? "Not available"}
                                    </Text>

                                </View>
                            )}



                            {/* SELECT BUTTON */}
                            <TouchableOpacity style={styles.selectButton} onPress={handleSelectBusiness}>
                                <Text style={styles.selectButtonText}>Select</Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    map: { flex: 1 },
    mapLegend: { position: "absolute", left: 12, right: 12, top: 220, alignItems: "center" },

    overlay: {
        position: "absolute",
        top: 20,
        left: 10,
        right: 10,
        padding: 10,
        borderRadius: 8,
        elevation: 5,
    },

    title: { fontSize: 22, fontWeight: "bold", marginBottom: 10 },
    input: { padding: 10, borderRadius: 6, borderWidth: 1, marginBottom: 8 },
    suggestionsBox: { backgroundColor: "white", borderRadius: 12, maxHeight: 190, marginBottom: 8, elevation: 10 },
    suggestionRow: { minHeight: 46, justifyContent: "center", paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#ddd" },
    suggestionText: { color: "#17211a", fontSize: 14 },

    button: { paddingVertical: 12, borderRadius: 6, alignItems: "center" },
    buttonText: { fontSize: 16, fontWeight: "600" },

    twoButtonRow: { flexDirection: "row", gap: 10, marginTop: 8 },

    refreshBtn: {
        width: "30%",
        backgroundColor: "#999",
        paddingVertical: 12,
        borderRadius: 8,
        alignItems: "center",
    },

    refreshBtnText: { fontSize: 22, fontWeight: "700", color: "#333" },

    finalizeBtn: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 8,
        alignItems: "center",
    },

    zoomControls: {
        position: "absolute",
        bottom: 100,
        left: 10,
        gap: 10,
    },

    zoomButton: {
        width: 44,
        height: 44,
        backgroundColor: "white",
        borderRadius: 8,
        justifyContent: "center",
        alignItems: "center",
        elevation: 3,
    },

    zoomButtonText: { fontSize: 22, fontWeight: "800", color: "#007AFF" },

    zoomDivider: { height: 1, backgroundColor: "#ddd" },

    recenterButton: {
        position: "absolute",
        bottom: 215,
        left: 10,
        width: 44,
        height: 44,
        backgroundColor: "white",
        borderRadius: 8,
        justifyContent: "center",
        alignItems: "center",
        elevation: 5,
    },

    recenterButtonText: { fontSize: 22 },

    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.4)",
        justifyContent: "flex-end",
    },

    modalContent: {
        backgroundColor: "white",
        borderTopLeftRadius: 18,
        borderTopRightRadius: 18,
        maxHeight: "75%",
    },

    modalHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        padding: 20,
        borderBottomColor: "#eee",
        borderBottomWidth: 1,
    },

    modalTitle: { fontSize: 20, fontWeight: "700" },

    closeButton: {
        width: 32,
        height: 32,
        backgroundColor: "#eee",
        borderRadius: 16,
        justifyContent: "center",
        alignItems: "center",
    },

    closeButtonText: { fontSize: 16, fontWeight: "800" },

    modalBody: { padding: 20 },

    detailLabel: { fontSize: 14, fontWeight: "700", color: "#666", marginTop: 10 },
    detailValue: { fontSize: 16, color: "#333" },

    selectButton: {
        marginTop: 20,
        marginHorizontal: 20,
        marginBottom: 40,
        backgroundColor: "#3B82F6",
        paddingVertical: 14,
        borderRadius: 10,
        alignItems: "center",
    },

    selectButtonText: {
        color: "white",
        fontSize: 16,
        fontWeight: "700",
    },
    bookmarkButton: {
        position: "absolute",
        bottom: 80,
        right: 10,
        width: 44,
        height: 44,
        backgroundColor: "white",
        borderRadius: 8,
        justifyContent: "center",
        alignItems: "center",
        elevation: 5,
    },

    bookmarkIcon: {
        fontSize: 22,
    },
    googleMapsButton: {
        position: "absolute",
        bottom: 10,
        right: 10,
        width: 50,
        height: 50,
        backgroundColor: "white",
        borderRadius: 25,
        justifyContent: "center",
        alignItems: "center",
        elevation: 5,
    },

    googleMapsIcon: {
        fontSize: 26,
    },

});
