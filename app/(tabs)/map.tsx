import React, { useEffect, useState, useCallback, useRef } from "react";
import {
    StyleSheet,
    ActivityIndicator,
    Alert,
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    Modal,
    TextInput,
    Keyboard,
    useColorScheme,
    Linking
} from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import * as Location from "expo-location";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Constants from "expo-constants";
import { Colors } from "@/constants/theme";
import { useRouter } from 'expo-router';
import {
    fetchChargingStations,
    ChargingStation
} from "@/services/chargingStationService";
import { auth, db } from '@/firebase/firebaseConfig';          // import auth
import { logNearbyCharger } from '@/services/nearbyChargersLogger';  // import your logger
import { YelpBusiness, fetchYelpBusinesses } from "@/services/yelp";
import { logNearbyBusinessSimple } from "@/services/nearbyBusinessesLogger";
import { collection, getDocs } from "firebase/firestore";
import { EvilIcons, FontAwesome6, Ionicons } from '@expo/vector-icons';
import { Place, searchPlaces } from "@/services/directions";
import { apiErrorMessage } from "@/services/apiClient";
import { fetchNearbyGreenbookBusinesses } from "@/services/greenbookBusinesses";
import { MapLegend, MapMarkerVisual } from "@/components/MapMarker";

const MAX_VISIBLE_CHARGERS = 100;

export default function MapScreen() {
    const router = useRouter();
    const sysTheme = useColorScheme() ?? 'light'
    const theme = Colors[sysTheme];
    const safeInsets = useSafeAreaInsets();
    const [location, setLocation] = useState<Location.LocationObject | null>(null);
    const [posQuery, setPosQuery] = useState<string>("");
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [chargingStations, setChargingStations] = useState<ChargingStation[]>([]);
    const [selectedRadius, setSelectedRadius] = useState<number>(25);
    const [isLoadingStations, setIsLoadingStations] = useState<boolean>(false);
    const [searchAddress, setSearchAddress] = useState<string>("");
    const [showSearchInput, setShowSearchInput] = useState<boolean>(false);
    const [suggestions, setSuggestions] = useState<Place[]>([]);
    const [searchingPlaces, setSearchingPlaces] = useState(false);
    const mapRef = useRef<MapView>(null);
    const apiKey = Constants.expoConfig?.extra?.googleMapsApiKey;
    const [recommendedBusinesses, setRecommendedBusinesses] = useState<YelpBusiness[]>([]);
    const [stationLimit, setStationLimit] = useState(25);
    const radiusOptions = [5, 10, 15, 25];
    const stationLimitOptions = [25, 50, 100];

    useEffect(() => {
        if (!showSearchInput || searchAddress.trim().length < 2) { setSuggestions([]); return; }
        let active = true;
        const timer = setTimeout(async () => {
            try {
                setSearchingPlaces(true);
                const results = await searchPlaces(searchAddress, location ? { latitude: location.coords.latitude, longitude: location.coords.longitude } : undefined);
                if (active) setSuggestions(results);
            } catch (error) { setSuggestions([]); setErrorMsg(apiErrorMessage(error, "Place search is unavailable.")); }
            finally { if (active) setSearchingPlaces(false); }
        }, 320);
        return () => { active = false; clearTimeout(timer); };
    }, [searchAddress, showSearchInput, location]);

    const choosePlace = (place: Place) => {
        const next = { coords: { latitude: place.latitude, longitude: place.longitude, altitude: null, accuracy: null, heading: null, speed: null }, timestamp: Date.now() } as Location.LocationObject;
        setSearchAddress(place.label); setSuggestions([]); setShowSearchInput(false); setLocation(next);
        mapRef.current?.animateToRegion({ latitude: place.latitude, longitude: place.longitude, latitudeDelta: .1, longitudeDelta: .1 }, 700);
        Keyboard.dismiss();
    };



    type BusinessWithReviews = YelpBusiness & {
        reviews: Review[];
        avgRating: number;
        isCharger?: boolean;
        source?: 'greenbook';
        ownershipStatus?: string;
    };

    type Review = {
        id: string;
        userId: string;
        userName?: string;
        rating: number;
        text: string;
    };


    const [selectedBusiness, setSelectedBusiness] = useState<BusinessWithReviews | null>(null);


    const defaultRegion = {
        latitude: 33.7756,
        longitude: -84.3963,
        latitudeDelta: 0.2,
        longitudeDelta: 0.2,
    };

    async function loadBusinessReviews(businessId: string): Promise<Review[]> {
        const snap = await getDocs(
            collection(db, "reviews", businessId, "userReviews")
        );

        return snap.docs.map(d => {
            const data = d.data();
            return {
                id: d.id,
                userId: data.userId,
                userName: data.userName ?? "User",
                rating: data.rating ?? 0,
                text: data.text ?? "",
            } as Review;
        });
    }



    const searchLocation = async () => {
        if (!searchAddress.trim()) {
            Alert.alert("Error", "Please enter an address or coordinates");
            return;
        }

        Keyboard.dismiss();
        setIsLoadingStations(true);

        try {
            const coordMatch = searchAddress.match(/^(-?\d+\.?\d*),\s*(-?\d+\.?\d*)$/);

            if (coordMatch) {
                const lat = parseFloat(coordMatch[1]);
                const lon = parseFloat(coordMatch[2]);

                const newLocation = {
                    coords: {
                        latitude: lat,
                        longitude: lon,
                        altitude: 0,
                        accuracy: 0,
                        heading: 0,
                        speed: 0
                    },
                    timestamp: Date.now(),
                } as Location.LocationObject;

                setLocation(newLocation);
                setPosQuery(`${lat.toFixed(5)},${lon.toFixed(5)}`);
                setShowSearchInput(false);

                mapRef.current?.animateToRegion({
                    latitude: lat,
                    longitude: lon,
                    latitudeDelta: 0.1,
                    longitudeDelta: 0.1,
                }, 1000);
            } else {
                const geocoded = await Location.geocodeAsync(searchAddress);

                if (geocoded && geocoded.length > 0) {
                    const { latitude, longitude } = geocoded[0];

                    const newLocation = {
                        coords: {
                            latitude,
                            longitude,
                            altitude: 0,
                            accuracy: 0,
                            heading: 0,
                            speed: 0
                        },
                        timestamp: Date.now(),
                    } as Location.LocationObject;

                    setLocation(newLocation);
                    setPosQuery(`${latitude.toFixed(5)},${longitude.toFixed(5)}`);
                    setShowSearchInput(false);

                    mapRef.current?.animateToRegion({
                        latitude,
                        longitude,
                        latitudeDelta: 0.1,
                        longitudeDelta: 0.1,
                    }, 1000);
                } else {
                    Alert.alert("Error", "Address not found. Try coordinates (lat,lon)");
                }
            }
        } catch (error) {
            console.error("Geocoding error:", error);
            Alert.alert("Error", "Could not find location. Try format: 33.7756,-84.3963");
        } finally {
            setIsLoadingStations(false);
        }
    };

    const zoomIn = async () => {
        if (!mapRef.current) return;
        const camera = await mapRef.current.getCamera();
        if (camera && camera.zoom) {
            mapRef.current.animateCamera(
                { ...camera, zoom: camera.zoom + 1 },
                { duration: 300 }
            );
        }
    };

    const zoomOut = async () => {
        if (!mapRef.current) return;
        const camera = await mapRef.current.getCamera();
        if (camera && camera.zoom) {
            mapRef.current.animateCamera(
                { ...camera, zoom: Math.max(camera.zoom - 1, 3) },
                { duration: 300 }
            );
        }
    };

    const recenterToUserLocation = () => {
        if (!mapRef.current || !location) return;

        mapRef.current.animateToRegion({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            latitudeDelta: 0.1,
            longitudeDelta: 0.1,
        }, 500);
    };

    useEffect(() => {
        (async () => {
            try {
                let { status } = await Location.requestForegroundPermissionsAsync();

                if (status !== "granted") {
                    console.warn("📍 Location permission denied, defaulting to Georgia Tech");
                    setLocation({
                        coords: { latitude: 33.7756, longitude: -84.3963, altitude: 0, accuracy: 0, heading: 0, speed: 0 },
                        timestamp: Date.now(),
                    } as Location.LocationObject);
                    setPosQuery("33.7756,-84.3963");
                    return;
                }

                const currentLocation = await Location.getCurrentPositionAsync({
                    accuracy: Location.Accuracy.High,
                    mayShowUserSettingsDialog: true,
                });

                const { latitude, longitude } = currentLocation.coords;
                const query = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;

                console.log("📍 Using current location:", query);
                setPosQuery(query);
                setLocation(currentLocation);
            } catch (err) {
                console.error("❌ Error getting location:", err);
                console.log("📍 Falling back to Georgia Tech");
                setLocation({
                    coords: { latitude: 33.7756, longitude: -84.3963, altitude: 0, accuracy: 0, heading: 0, speed: 0 },
                    timestamp: Date.now(),
                } as Location.LocationObject);
                setPosQuery("33.7756,-84.3963");
            }
        })();
    }, []);

    const loadChargingStations = useCallback(async () => {
        if (!location) return;

        setIsLoadingStations(true);

        const lat = location.coords.latitude;
        const lon = location.coords.longitude;

        try {
            console.log("⚡ Attempting REAL charger fetch…");

            const stations = await fetchChargingStations(lat, lon, selectedRadius);

            // If stations is missing, invalid, empty → fallback
            if (!stations || !Array.isArray(stations) || stations.length === 0) {
                console.warn("Real fetch returned no stations; keeping the last successful results");
                setErrorMsg(`No charging stations found within ${selectedRadius} miles.`);
                return;
            }

            // Otherwise, success
            console.log(`✅ Loaded ${stations.length} REAL chargers`);
            setChargingStations(stations.slice(0, MAX_VISIBLE_CHARGERS));
            setErrorMsg(null);

        } catch (err) {
            console.error("Real charger refresh failed; keeping the last successful results", err);
            setErrorMsg(apiErrorMessage(err, "Charging stations are unavailable."));

        } finally {
            setIsLoadingStations(false);
        }
    }, [location, selectedRadius]);


    useEffect(() => {
        if (location) {
            loadChargingStations();
        }
    }, [location, loadChargingStations]);

    const loadRecommended = async () => {
        if (!location) return;
        try {
            const latitude = location.coords.latitude;
            const longitude = location.coords.longitude;
            const [yelpResult, greenbookResult] = await Promise.allSettled([
                fetchYelpBusinesses({
                    latitude,
                    longitude,
                    radiusMeters: selectedRadius * 1609,
                    limit: 15,
                    filterBlackOwned: true,
                    filterWomenOwned: true,
                    filterLandmarks: true,
                }),
                fetchNearbyGreenbookBusinesses(latitude, longitude, selectedRadius),
            ]);
            if (yelpResult.status === 'rejected' && greenbookResult.status === 'rejected') {
                throw yelpResult.reason;
            }
            const yelpBusinesses = yelpResult.status === 'fulfilled' ? yelpResult.value : [];
            const greenbookBusinesses = greenbookResult.status === 'fulfilled' ? greenbookResult.value : [];
            const recs = [...new Map(
                [...greenbookBusinesses, ...yelpBusinesses].map((business) => [business.id, business]),
            ).values()];
            console.log(`Found ${greenbookBusinesses.length} Greenbook and ${yelpBusinesses.length} Yelp businesses/landmarks`);
            setRecommendedBusinesses(recs);
            Alert.alert(
                "Recommendations loaded",
                `${greenbookBusinesses.length} Greenbook and ${yelpBusinesses.length} Yelp places found`,
            );
        } catch (err) {
            console.error("Error fetching recommendations", err);
            Alert.alert("Recommendations unavailable", apiErrorMessage(err, "Could not load nearby places."));
        }
    };


    if (!location) {
        return (
            <SafeAreaView style={styles.centered}>
                <ActivityIndicator size="large" color="#007AFF" />
            </SafeAreaView>
        );
    }

    const region = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        latitudeDelta: 0.1,
        longitudeDelta: 0.1,
    };

    console.log(`🗺️ Rendering map with ${chargingStations.length} stations`);

    return (
        <SafeAreaView style={[styles.container, { top: safeInsets.top }]}>
            <View style={[styles.controlsPanel, { backgroundColor: theme.primaryContainer }]}>
                <View style={styles.radiusContainer}>
                    <Text style={[styles.radiusLabel, { color: theme.onPrimaryContainer }]}>Radius:</Text>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.radiusScroll}
                    >
                        {radiusOptions.map((radius) => (
                            <TouchableOpacity
                                key={radius}
                                style={[
                                    styles.radiusButton,
                                    {
                                        backgroundColor: selectedRadius === radius ? theme.inversePrimary : theme.primary
                                    }
                                ]}
                                onPress={() => {
                                    setSelectedRadius(radius);
                                    setRecommendedBusinesses([]);
                                    setSelectedBusiness(null);
                                }}
                            >
                                <Text
                                    style={[
                                        styles.radiusButtonText,
                                        { color: selectedRadius === radius ? theme.onPrimaryContainer : theme.onPrimary }
                                    ]}
                                >
                                    {radius} mi
                                </Text>
                            </TouchableOpacity>

                        ))}
                    </ScrollView>
                </View>

                <View style={styles.radiusContainer}>
                    <Text style={[styles.radiusLabel, { color: theme.onPrimaryContainer }]}>Show:</Text>
                    <View style={styles.limitRow}>
                        {stationLimitOptions.map(limit => (
                            <TouchableOpacity
                                key={limit}
                                style={[styles.limitButton, stationLimit === limit && styles.limitButtonActive]}
                                onPress={() => setStationLimit(limit)}
                            >
                                <Text style={[styles.limitButtonText, stationLimit === limit && styles.limitButtonTextActive]}>{limit}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                <View style={styles.buttonRow}>
                    <TouchableOpacity
                        style={[styles.actionButton, { backgroundColor: theme.primary }]}
                        onPress={loadChargingStations}
                        disabled={isLoadingStations}
                    >
                        <EvilIcons name="refresh" size={28} color="white" />
                        <Text style={[styles.actionButtonText, { color: theme.onPrimary }]}>
                            {isLoadingStations ? "Loading..." : "Refresh"}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.actionButton, { backgroundColor: theme.primary }]}
                        onPress={() => setShowSearchInput(!showSearchInput)}
                    >
                        <EvilIcons name="search" size={28} color="white" />
                        <Text style={[styles.actionButtonText, { color: theme.onPrimary }]}>
                            Search Location
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.actionButton, { backgroundColor: theme.primary }]}
                        onPress={() => {
                            if (recommendedBusinesses.length) {
                                setRecommendedBusinesses([]);
                                setSelectedBusiness(null);
                            } else {
                                void loadRecommended();
                            }
                        }}
                        disabled={isLoadingStations}
                    >
                        <Ionicons name="business-outline" size={28} color="white" />
                        <Text style={[styles.actionButtonText, { color: theme.onPrimary }]}>
                            {recommendedBusinesses.length ? "Clear Businesses" : "Known Business"}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.actionButton, { backgroundColor: theme.primary }]}
                        onPress={() => router.navigate('/recommend')}
                        disabled={isLoadingStations}
                    >
                        <FontAwesome6 name="flag" size={28} color="white" />
                        <Text style={[styles.actionButtonText, { color: theme.onPrimary }]}>
                            Recommend Businesses
                        </Text>
                    </TouchableOpacity>

                </View>

                {showSearchInput && (
                    <View style={styles.searchContainer}>
                        <TextInput
                            style={styles.searchInput}
                            placeholder="Enter address or coordinates (lat,lon)"
                            value={searchAddress}
                            onChangeText={setSearchAddress}
                            onSubmitEditing={searchLocation}
                        />
                        <TouchableOpacity
                            style={styles.searchButton}
                            onPress={searchLocation}
                        >
                            <Text style={styles.searchButtonText}>Go</Text>
                        </TouchableOpacity>
                        {(searchingPlaces || suggestions.length > 0) && <View style={styles.suggestionsBox}>
                            {searchingPlaces && <ActivityIndicator size="small" color={theme.primary} />}
                            {suggestions.map(place => <TouchableOpacity key={place.id} style={styles.suggestionRow} onPress={() => choosePlace(place)}><Ionicons name="location-outline" size={18} color={theme.primary} /><Text style={styles.suggestionText} numberOfLines={2}>{place.label}</Text></TouchableOpacity>)}
                        </View>}
                    </View>
                )}

                <View style={styles.countContainer}>
                    <Text style={[styles.countText, { color: theme.onPrimaryContainer }]}>
                        Showing {Math.min(chargingStations.length, stationLimit)} of {chargingStations.length} stations
                    </Text>
                </View>
            </View>

            <MapView
                ref={mapRef}
                style={styles.map}
                provider={PROVIDER_GOOGLE}
                initialRegion={region}
                userInterfaceStyle={sysTheme}
                showsUserLocation
                showsMyLocationButton
                minZoomLevel={3}
                maxZoomLevel={20}
            >
                <Marker
                    tracksViewChanges={false}
                    coordinate={{
                        latitude: location.coords.latitude,
                        longitude: location.coords.longitude,
                    }}
                    title={errorMsg ? "Default Location: Georgia Tech" : "You are here"}
                    description={errorMsg ?? undefined}
                    anchor={{ x: 0.5, y: 1 }}
                ><MapMarkerVisual kind="user" /></Marker>

                {recommendedBusinesses.map((biz) => (
                    <Marker
                        tracksViewChanges={false}
                        key={`biz-${biz.id}`}
                        coordinate={{
                            latitude: biz.coordinates.latitude,
                            longitude: biz.coordinates.longitude,
                        }}
                        title={biz.name}
                        description={biz.location.address1 ?? ""}
                        anchor={{ x: 0.5, y: 1 }}
                        onPress={async () => {
                            const reviews = await loadBusinessReviews(biz.id);

                            const avgRating =
                                reviews.length > 0
                                    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
                                    : 0;

                            setSelectedBusiness({
                                ...biz,
                                reviews,
                                avgRating,
                            });
                        }}


                    ><MapMarkerVisual kind="place" /></Marker>
                ))}



                {chargingStations.slice(0, stationLimit).map((station, index) => {
                    if (index === 0) {
                        console.log(`🎯 Rendering first marker: ${station.title} at ${station.latitude}, ${station.longitude}`);
                    }

                    return (
                        <Marker
                            tracksViewChanges={false}
                            key={`station-${station.id}`}
                            coordinate={{
                                latitude: station.latitude,
                                longitude: station.longitude,
                            }}
                            onPress={async () => {
                                console.log(`Marker pressed: ${station.title}`);

                                // ⭐ 1. Build charger review ID
                                const chargerReviewId = `charger_${station.id}`;

                                // ⭐ 2. Load charger reviews from Firestore
                                const reviews = await loadBusinessReviews(chargerReviewId);

                                // ⭐ 3. Compute average rating
                                const avgRating =
                                    reviews.length > 0
                                        ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
                                        : 0;

                                // ⭐ 4. Open universal business modal with charger data
                                setSelectedBusiness({
                                    id: chargerReviewId,
                                    name: station.title,
                                    url: "", is_closed: false, categories: [],
                                    coordinates: { latitude: station.latitude, longitude: station.longitude },
                                    location: { address1: station.addressLine1 ?? "Charging Station", city: station.town ?? "", state: station.state ?? "", country: "US" },
                                    reviews,
                                    avgRating,
                                    isCharger: true,
                                });

                                // ⭐ 5. Still log analytics if necessary
                                logNearbyCharger({
                                    user_id: auth.currentUser?.uid ?? 'unknown',
                                    station_id: station.id.toString(),
                                    station_name: station.title,
                                    address: station.addressLine1 ?? '',
                                    city: station.town ?? '',
                                    state: station.state ?? '',
                                    connector_type: station.speedCategory,
                                    latitude: station.latitude,
                                    longitude: station.longitude,
                                    network: station.operator ?? '',
                                    num_chargers: station.numberOfPoints ?? 1,
                                });
                            }}
                            anchor={{ x: 0.5, y: 1 }}
                        >
                            <MapMarkerVisual kind="charger" />
                        </Marker>
                    );
                })}
            </MapView>

            {selectedBusiness && (
                <Modal
                    visible={!!selectedBusiness}
                    transparent={true}
                    animationType="slide"
                    onRequestClose={() => setSelectedBusiness(null)}
                >
                    <View style={styles.modalOverlay}>
                        <View style={styles.BusinessModalContent}>
                            <Text style={styles.modalTitle}>{selectedBusiness.name}</Text>
                            <Text style={styles.popup_heading}>{selectedBusiness.name}</Text>
                            <Text style={styles.detailValue}>{selectedBusiness.location.address1}</Text>
                            {!!selectedBusiness.categories[0]?.title && (
                                <Text style={styles.detailValue}>{selectedBusiness.categories[0].title}</Text>
                            )}
                            {!!selectedBusiness.ownershipStatus && (
                                <Text style={styles.detailValue}>{selectedBusiness.ownershipStatus}</Text>
                            )}
                            {selectedBusiness.avgRating > 0 && (
                                <Text style={{
                                    fontSize: 20,
                                    fontWeight: "700",
                                    color: theme.primary,
                                    marginTop: 10,
                                    marginBottom: 5,
                                }}>
                                    ⭐ {selectedBusiness.avgRating.toFixed(1)} / 5
                                </Text>
                            )}


                            {selectedBusiness.reviews?.length > 0 && (
                                <View style={{
                                    maxHeight: 150,
                                    width: "100%",
                                    borderWidth: 1,
                                    borderColor: theme.outline,
                                    borderRadius: 8,
                                    padding: 10,
                                    marginTop: 10,
                                }}>
                                    <ScrollView>
                                        {selectedBusiness.reviews.slice(0, 3).map((rev, idx) => (
                                            <View key={idx} style={{ marginBottom: 10 }}>

                                                {/* Username */}
                                                <Text style={{
                                                    color: theme.onBackground,
                                                    fontWeight: "700",
                                                    marginBottom: 2
                                                }}>
                                                    {rev.userName ?? "User"}
                                                </Text>

                                                {/* Rating */}
                                                <Text style={{
                                                    color: theme.primary,
                                                    fontWeight: "600",
                                                    marginBottom: 2
                                                }}>
                                                    ⭐ {rev.rating}/5
                                                </Text>

                                                {/* Review text */}
                                                <Text style={{ color: theme.onSurfaceVariant }}>
                                                    {rev.text}
                                                </Text>
                                            </View>
                                        ))}

                                    </ScrollView>

                                    {selectedBusiness.reviews.length > 3 && (
                                        <TouchableOpacity
                                            onPress={() =>
                                                router.push({
                                                    pathname: "/reviews",
                                                    params: { id: selectedBusiness.id },
                                                } as any)
                                            }
                                        >

                                            <Text style={{ color: theme.primary, marginTop: 5 }}>
                                                View all reviews ({selectedBusiness.reviews.length})
                                            </Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            )}


                            <TouchableOpacity
                                style={[styles.goToMapsButton, { backgroundColor: theme.primary }]}
                                onPress={() => {
                                    const lat = selectedBusiness.coordinates.latitude;
                                    const lng = selectedBusiness.coordinates.longitude;
                                    const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
                                    Linking.openURL(url).catch(err => console.error("Error opening maps:", err));
                                }}
                            >
                                <Text style={[styles.goToMapsButtonText, { color: theme.onPrimary }]}>
                                    Go to Maps
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.goToMapsButton, { backgroundColor: theme.primary, marginTop: 10 }]}
                                onPress={() => {
                                    const biz = selectedBusiness;
                                    setSelectedBusiness(null);
                                    router.navigate({
                                        pathname: "/review",
                                        params: {
                                            id: biz.id,
                                            name: biz.name
                                        }
                                    });
                                }}
                            >
                                <Text style={[styles.goToMapsButtonText, { color: theme.onPrimary }]}>
                                    Write a Review
                                </Text>
                            </TouchableOpacity>


                            <TouchableOpacity
                                style={[styles.closeButton, { backgroundColor: theme.secondary, marginTop: 10 }]}
                                onPress={() => setSelectedBusiness(null)}
                            >
                                <Text style={[styles.closeButtonText, { color: theme.onSecondary }]}>Close</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>
            )}



            <View style={styles.zoomControls}>
                <TouchableOpacity
                    style={styles.zoomButton}
                    onPress={zoomIn}
                    activeOpacity={0.7}
                >
                    <Text style={styles.zoomButtonText}>+</Text>
                </TouchableOpacity>
                <View style={styles.zoomDivider} />
                <TouchableOpacity
                    style={styles.zoomButton}
                    onPress={zoomOut}
                    activeOpacity={0.7}
                >
                    <Text style={styles.zoomButtonText}>−</Text>
                </TouchableOpacity>
            </View>

            <TouchableOpacity
                style={styles.recenterButton}
                onPress={recenterToUserLocation}
                activeOpacity={0.7}
            >
                <Text style={styles.recenterButtonText}>📍</Text>
            </TouchableOpacity>

            <View style={styles.legend}><MapLegend items={["charger", "place", "user"]} /></View>

            {isLoadingStations && (
                <View style={styles.loadingOverlay}>
                    <View style={styles.loadingBox}>
                        <ActivityIndicator size="large" color="#007AFF" />
                        <Text style={styles.loadingText}>Loading stations...</Text>
                    </View>
                </View>
            )}

            

        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    map: {
        flex: 1,
    },
    centered: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    controlsPanel: {
        position: "absolute",
        top: 10,
        left: 10,
        right: 10,
        zIndex: 10,
        backgroundColor: "white",
        borderRadius: 12,
        padding: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
    },
    radiusContainer: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 8,
    },
    radiusLabel: {
        fontSize: 14,
        fontWeight: "600",
        marginRight: 8,
        color: "#333",
    },
    radiusScroll: {
        flex: 1,
    },
    radiusButton: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: "#f0f0f0",
        marginRight: 8,
        borderWidth: 1,
        borderColor: "#e0e0e0",
    },
    radiusButtonActive: {
        backgroundColor: "#007AFF",
        borderColor: "#007AFF",
    },
    radiusButtonText: {
        fontSize: 14,
        fontWeight: "500",
        color: "#666",
    },
    radiusButtonTextActive: {
        color: "white",
        fontWeight: "600",
    },
    buttonRow: {
        flexDirection: "row",
        gap: 8,
        marginBottom: 8,
    },
    actionButton: {
        flex: 1,
        backgroundColor: "#007AFF",
        borderRadius: 8,
        paddingVertical: 10,
        paddingHorizontal: 12,
        alignItems: "center",
    },
    actionButtonText: {
        color: "white",
        fontSize: 11,
        fontWeight: "normal",
        textAlign: 'center'
    },
    searchContainer: {
        flexDirection: "row",
        marginBottom: 8,
        gap: 8,
    },
    searchInput: {
        flex: 1,
        backgroundColor: "#f5f5f5",
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        fontSize: 13,
        borderWidth: 1,
        borderColor: "#ddd",
    },
    searchButton: {
        backgroundColor: "#34c759",
        borderRadius: 8,
        paddingHorizontal: 20,
        justifyContent: "center",
    },
    searchButtonText: {
        color: "white",
        fontSize: 14,
        fontWeight: "600",
    },
    limitRow: { flexDirection: "row", gap: 6 },
    limitButton: { minWidth: 46, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 12, backgroundColor: "rgba(255,255,255,.18)", alignItems: "center" },
    limitButtonActive: { backgroundColor: "#C8FF52" },
    limitButtonText: { color: "white", fontSize: 12, fontWeight: "800" },
    limitButtonTextActive: { color: "#183126" },
    suggestionsBox: { position: "absolute", top: 52, left: 0, right: 0, zIndex: 100, padding: 8, borderRadius: 14, backgroundColor: "white", elevation: 12 },
    suggestionRow: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 46, paddingHorizontal: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#d1d5db" },
    suggestionText: { flex: 1, color: "#17211a", fontSize: 14 },
    countContainer: {
        alignItems: "center",
    },
    countText: {
        fontSize: 12,
        color: "#666",
        fontWeight: "500",
    },
    pinContainer: {
        width: 20,
        height: 26,
        alignItems: "center",
        justifyContent: "flex-start",
    },
    pinHead: {
        width: 16,
        height: 16,
        borderRadius: 8,
        borderWidth: 2,
        borderColor: "white",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.5,
        shadowRadius: 3,
        elevation: 5,
    },
    pinPoint: {
        width: 0,
        height: 0,
        backgroundColor: "transparent",
        borderStyle: "solid",
        borderLeftWidth: 5,
        borderRightWidth: 5,
        borderTopWidth: 8,
        borderLeftColor: "transparent",
        borderRightColor: "transparent",
        marginTop: -1,
    },
    zoomControls: {
        position: "absolute",
        bottom: 110,
        left: 10,
        backgroundColor: "white",
        borderRadius: 8,
        overflow: "hidden",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
    },
    zoomButton: {
        width: 44,
        height: 44,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "white",
    },
    zoomButtonText: {
        fontSize: 24,
        fontWeight: "600",
        color: "#007AFF",
    },
    zoomDivider: {
        height: 1,
        backgroundColor: "#e0e0e0",
    },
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
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
    },
    recenterButtonText: {
        fontSize: 22,
    },
    legend: {
        position: "absolute",
        bottom: 100,
        right: 10,
        backgroundColor: "white",
        borderRadius: 8,
        padding: 10,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
    },
    legendTitle: {
        fontSize: 12,
        fontWeight: "bold",
        marginBottom: 6,
        color: "#333",
    },
    legendItem: {
        flexDirection: "row",
        alignItems: "center",
        marginVertical: 4,
    },
    legendPinContainer: {
        alignItems: "center",
        justifyContent: "flex-end",
        marginRight: 8,
        marginBottom: 2,
    },
    legendPinHead: {
        width: 12,
        height: 12,
        borderRadius: 6,
        borderWidth: 1.5,
        borderColor: "white",
    },
    legendPinPoint: {
        width: 0,
        height: 0,
        backgroundColor: "transparent",
        borderStyle: "solid",
        borderLeftWidth: 4,
        borderRightWidth: 4,
        borderTopWidth: 6,
        borderLeftColor: "transparent",
        borderRightColor: "transparent",
        marginTop: -1,
    },
    legendText: {
        fontSize: 11,
        color: "#555",
    },
    loadingOverlay: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(0, 0, 0, 0.3)",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 20,
    },
    loadingBox: {
        backgroundColor: "white",
        borderRadius: 12,
        padding: 20,
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
    },
    loadingText: {
        marginTop: 12,
        fontSize: 14,
        color: "#333",
        fontWeight: "500",
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        justifyContent: "flex-end",
    },
    modalContent: {
        backgroundColor: "white",
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: "80%",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
    },
    BusinessModalContent: {
        width: "100%",           // fill full width (or you might use "95%" for margin)
        //maxHeight: "50%",      // optional — you can remove maxHeight if you want more height
        backgroundColor: "white",
        borderTopLeftRadius: 20,  // give it a bottom‐sheet feel
        borderTopRightRadius: 20,
        padding: 20,
        alignItems: "center",
    },
    goToMapsButton: {
        width: "100%",           // full width of modal
        paddingVertical: 16,     // increase height for bigger button
        borderRadius: 8,
        alignItems: "center",
        marginTop: 20,
    },
    goToMapsButtonText: {
        fontSize: 18,            // bigger text
        fontWeight: "600",
    },
    modalHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: "#e0e0e0",
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: "bold",
        color: "#333",
        flex: 1,
        paddingRight: 10,
    },
    closeButton: {
        width: '50%',
        borderRadius: 16,
        padding: 4,
        backgroundColor: "#f0f0f0",
        justifyContent: "center",
        alignItems: "center",
    },
    closeButtonText: {
        fontSize: 14,
        color: "#666",
        fontWeight: "bold",
    },
    modalBody: {
        padding: 20,
    },
    detailRow: {
        marginBottom: 16,
    },
    detailLabel: {
        fontSize: 13,
        fontWeight: "600",
        color: "#666",
        marginBottom: 4,
    },
    popup_heading: {
        fontSize: 18,
        fontWeight: "bold",
        marginBottom: 8,
    },
    detailValue: {
        fontSize: 15,
        color: "#333",
    },
    connectionsSection: {
        marginTop: 16,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: "#e0e0e0",
    },
    sectionTitle: {
        fontSize: 15,
        fontWeight: "bold",
        color: "#333",
        marginBottom: 12,
    },
    connectionItem: {
        marginBottom: 8,
    },
    connectionText: {
        fontSize: 14,
        color: "#555",
    },
});

