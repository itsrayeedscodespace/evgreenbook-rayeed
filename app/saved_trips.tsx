import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    StyleSheet,
    ActivityIndicator,
    Alert
} from "react-native";
import { Colors } from "@/constants/theme";
import { loadAllUserTrips, deleteUserTrip } from "@/services/routePlannerLogger";
import { auth } from "@/firebase/firebaseConfig";
import { useColorScheme } from "react-native";
import { useRouter } from "expo-router";


export default function SavedTripsScreen() {
    const themeMode = useColorScheme() ?? "light";
    const theme = Colors[themeMode];
    const router = useRouter();

    const [trips, setTrips] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function fetchTrips() {
            const uid = auth.currentUser?.uid ?? "unknown";
            const results = await loadAllUserTrips(uid);
            setTrips(results);
            setLoading(false);
        }
        fetchTrips();
    }, []);

    return (
        <View style={[styles.container, { backgroundColor: theme.background }]}>
            {/* Top color bar */}
            <View style={[styles.topBar, { backgroundColor: theme.primary }]} />

            {loading ? (
                <ActivityIndicator
                    size="large"
                    color={theme.primary}
                    style={{ marginTop: 30 }}
                />
            ) : trips.length === 0 ? (
                <Text style={{ color: theme.onBackground, marginTop: 40, fontSize: 16 }}>
                    No saved trips yet.
                </Text>
            ) : (
                <ScrollView style={{ width: "100%" }}>
                    {trips.map((trip) => (
                        <TouchableOpacity
                            key={trip.id}
                            style={[
                                styles.tripCard,
                                { backgroundColor: theme.surfaceContainerHigh },
                            ]}
                            onPress={() =>
                                router.push(`/load_saved_trip?tripId=${trip.id}`)
                            }
                        >
                            <View>
                                <Text style={[styles.tripName, { color: theme.onBackground }]}>
                                    {trip.name_trip}
                                </Text>
                                <Text
                                    style={[styles.tripSub, { color: theme.onSurfaceVariant }]}
                                >
                                    {new Date(trip.created_at).toLocaleString()}
                                </Text>
                            </View>

                            <View style={styles.rightIcons}>


                                <TouchableOpacity
                                    style={styles.trashButton}
                                    onPress={async () => {
                                        const uid = auth.currentUser?.uid ?? "unknown";

                                        Alert.alert(
                                            "Delete Trip",
                                            `Delete "${trip.name_trip}"?`,
                                            [
                                                { text: "Cancel", style: "cancel" },
                                                {
                                                    text: "Delete",
                                                    style: "destructive",
                                                    onPress: async () => {
                                                        const ok = await deleteUserTrip(uid, trip.id);
                                                        if (ok) {
                                                            // remove locally
                                                            setTrips(prev => prev.filter(t => t.id !== trip.id));
                                                        }
                                                    }
                                                }
                                            ]
                                        );
                                    }}
                                >
                                    <Text style={styles.trashIcon}>🗑️</Text>
                                    
                                </TouchableOpacity>
                                <Text style={styles.arrow}>{">"}</Text>
                            </View>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    topBar: {
        width: "100%",
        height: 100,
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: -1,
    },

    container: {
        flex: 1,
        paddingTop: 60,
        paddingHorizontal: 20,
        alignItems: "center",
    },

    header: {
        fontSize: 28,
        fontWeight: "800",
        marginBottom: 20,
    },

    tripCard: {
        width: "100%",
        padding: 18,
        borderRadius: 12,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 14,
    },

    tripName: {
        fontSize: 18,
        fontWeight: "600",
    },

    tripSub: {
        fontSize: 14,
        marginTop: 4,
    },

    arrow: {
        fontSize: 22,
        fontWeight: "800",
        color: "#999",
    },
    rightIcons: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },

    trashButton: {
        paddingHorizontal: 6,
        paddingVertical: 4,
    },

    trashIcon: {
        fontSize: 20,
    },
});
