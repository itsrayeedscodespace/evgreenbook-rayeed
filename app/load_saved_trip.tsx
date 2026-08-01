import { Linking } from "react-native";

import React, { useEffect, useState, useRef } from "react";
import {
    View,
    Text,
    StyleSheet,
    ActivityIndicator,
    ScrollView,
    TouchableOpacity,
} from "react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import { Colors } from "@/constants/theme";
import { useLocalSearchParams } from "expo-router";
import { loadSavedRoute } from "@/services/routePlannerLogger";
import { fetchRouteFromCoords } from "@/services/directions";
import { decodePolyline } from "@/services/routeUtils";
import { GetYelpFromLocation, fetchYelpBusinesses } from "@/services/yelp";
import { auth } from "@/firebase/firebaseConfig";
import { useColorScheme } from "react-native";
import { MapLegend, MapMarkerVisual } from "@/components/MapMarker";

export default function LoadSavedTripScreen() {
    const { tripId } = useLocalSearchParams();
    const userId = auth.currentUser?.uid ?? "unknown";

    const themeMode = useColorScheme() ?? "light";
    const theme = Colors[themeMode];

    const mapRef = useRef<MapView>(null);

    const [loading, setLoading] = useState(true);
    const [trip, setTrip] = useState<any>(null);
    const [routeCoords, setRouteCoords] = useState<any[]>([]);
    const [businessLocations, setBusinessLocations] = useState<any[]>([]);

    useEffect(() => {
        async function load() {
            setLoading(true);

            // 1) Load from Firestore
            const saved = await loadSavedRoute(userId, tripId as string);
            if (!saved) {
                setLoading(false);
                return;
            }
            setTrip(saved);

            // 2) Rebuild route
            setRouteCoords(saved.route_coords ?? []);


            // 3) Fetch business details
            // ⭐ FINAL STOP LIST
            const stopList: any[] = [];

            // 1️⃣ Load Yelp businesses safely
            for (const stop of saved.selected_businesses || []) {
                if (stop.isCharger) continue; // safety

                // Only treat as Yelp ID if it looks like a Yelp business ID
                const looksLikeYelpId =
                    typeof stop.id === "string" &&
                    !stop.id.startsWith("charger-") &&
                    stop.id.length < 50; // real Yelp IDs are short, Firebase IDs are long

                if (!looksLikeYelpId) {
                    console.warn("Skipping non-Yelp ID:", stop.id);
                    continue;
                }

                try {
                    const res = await GetYelpFromLocation({ id: stop.id });

                    if (res?.[0]) {
                        stopList.push({
                            id: res[0].id,
                            name: res[0].name,
                            lat: res[0].coordinates.latitude,
                            long: res[0].coordinates.longitude,
                            address: res[0].location.address1,
                            isCharger: false,
                        });
                    }
                } catch (err) {
                    console.warn("Yelp lookup failed:", stop.id, err);
                }
            }

            // 2️⃣ Load chargers directly (no Yelp lookup)
            for (const stop of saved.selected_chargers || []) {
                stopList.push({
                    id: stop.id,
                    name: stop.name,
                    lat: stop.lat,
                    long: stop.long,
                    address: stop.address ?? "Charging Station",
                    speedCategory: stop.speedCategory,
                    operator: stop.operator,
                    isCharger: true,
                });
            }

            setBusinessLocations(stopList);


            setLoading(false);
        }

        load();
    }, [tripId]);

    const zoomIn = async () => {
        const cam = await mapRef.current?.getCamera();
        if (cam) mapRef.current?.animateCamera({ ...cam, zoom: (cam.zoom ?? 10) + 1 });
    };

    const zoomOut = async () => {
        const cam = await mapRef.current?.getCamera();
        if (cam) mapRef.current?.animateCamera({ ...cam, zoom: Math.max((cam.zoom ?? 10) - 1, 3) });
    };

    const recenter = () => {
        if (!routeCoords.length) return;
        const mid = routeCoords[Math.floor(routeCoords.length / 2)];
        mapRef.current?.animateToRegion({
            latitude: mid.latitude,
            longitude: mid.longitude,
            latitudeDelta: 0.15,
            longitudeDelta: 0.15,
        });
    };

    if (loading || !trip)
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color={theme.primary} />
            </View>
        );

    return (
        <View style={styles.container}>
            <MapView
                ref={mapRef}
                provider={PROVIDER_GOOGLE}
                style={styles.map}
                initialRegion={{
                    latitude: trip.start_lat,
                    longitude: trip.start_long,
                    latitudeDelta: 0.3,
                    longitudeDelta: 0.3,
                }}
            >
                <Polyline coordinates={routeCoords} strokeColor={theme.primary} strokeWidth={4} />

                <Marker tracksViewChanges={false} coordinate={{ latitude: trip.start_lat, longitude: trip.start_long }} anchor={{ x: .5, y: 1 }}>
                    <MapMarkerVisual kind="start" />
                </Marker>
                <Marker tracksViewChanges={false} coordinate={{ latitude: trip.end_lat, longitude: trip.end_long }} anchor={{ x: .5, y: 1 }}>
                    <MapMarkerVisual kind="destination" />
                </Marker>

                {businessLocations.map((biz, i) => (
                    <Marker
                        tracksViewChanges={false}
                        key={i}
                        coordinate={{ latitude: biz.lat, longitude: biz.long }}
                        anchor={{ x: .5, y: 1 }}
                    ><MapMarkerVisual kind={biz.isCharger ? "charger" : "place"} selected /></Marker>
                ))}
            </MapView>

            <View style={styles.legend}><MapLegend /></View>

            <View style={[styles.overlay, { backgroundColor: theme.surface }]}>
                <Text style={[styles.title, { color: theme.onBackground }]}>
                    {trip.name_trip.replace("_", " → ")}
                </Text>

                <ScrollView style={{ maxHeight: 180 }}>
                    {businessLocations.map((biz, i) => (
                        <View key={i} style={styles.bizItem}>
                            <Text style={[styles.bizTitle, { color: theme.onBackground }]}>{biz.name}</Text>
                            <Text style={[styles.bizAddress, { color: theme.onSurfaceVariant }]}>
                                {biz.address}
                            </Text>
                        </View>
                    ))}
                </ScrollView>
            </View>

            <View style={styles.zoomControls}>
                <TouchableOpacity style={styles.zoomButton} onPress={zoomIn}>
                    <Text style={styles.zoomButtonText}>+</Text>
                </TouchableOpacity>
                <View style={styles.zoomDivider} />
                <TouchableOpacity style={styles.zoomButton} onPress={zoomOut}>
                    <Text style={styles.zoomButtonText}>−</Text>
                </TouchableOpacity>
            </View>

            <TouchableOpacity
                style={styles.googleMapsButton}
                onPress={() => {
                    const chargers = (trip.selected_chargers ?? []).map((stop: any) => `${stop.lat},${stop.long}`);
                    const waypointParam = chargers.length ? `&waypoints=${encodeURIComponent(chargers.join("|"))}` : "";
                    const url = `https://www.google.com/maps/dir/?api=1&origin=${trip.start_lat},${trip.start_long}&destination=${trip.end_lat},${trip.end_long}${waypointParam}&travelmode=driving`;
                    Linking.openURL(url);
                }}
            >
                <Text style={styles.googleMapsIcon}>🗺️</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.recenterButton} onPress={recenter}>
                <Text style={styles.recenterButtonText}>📍</Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    map: { flex: 1 },
    legend: { position: "absolute", left: 12, right: 12, bottom: 108, alignItems: "center" },
    overlay: {
        position: "absolute",
        top: 20,
        left: 10,
        right: 10,
        padding: 12,
        borderRadius: 8,
    },
    title: { fontSize: 22, fontWeight: "bold", marginBottom: 6 },
    bizItem: { paddingVertical: 8, borderBottomWidth: 0.7, borderColor: "#ddd" },
    bizTitle: { fontSize: 17, fontWeight: "600" },
    bizAddress: { fontSize: 14 },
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
    },
    zoomDivider: { height: 1, backgroundColor: "#ddd" },
    zoomButtonText: { fontSize: 22, fontWeight: "800", color: "#007AFF" },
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
    },
    recenterButtonText: { fontSize: 22 },
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    googleMapsButton: {
        position: "absolute",
        bottom: 40,
        right: 15,
        width: 52,
        height: 52,
        backgroundColor: "white",
        borderRadius: 26,
        justifyContent: "center",
        alignItems: "center",
        elevation: 6,
        shadowColor: "#000",
        shadowOpacity: 0.15,
        shadowRadius: 4,
    },
    googleMapsIcon: {
        fontSize: 26,
    },
});
