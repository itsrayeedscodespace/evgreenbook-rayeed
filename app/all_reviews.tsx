import { useLocalSearchParams } from "expo-router";
import { View, Text, ScrollView, StyleSheet, useColorScheme } from "react-native";
import { db } from "@/firebase/firebaseConfig";
import { collection, getDocs } from "firebase/firestore";
import { useEffect, useState } from "react";
import { Colors } from "@/constants/theme";

export default function AllReviews() {
    const { id } = useLocalSearchParams();
    const [reviews, setReviews] = useState<any[]>([]);
    const colorScheme = useColorScheme();
    const theme = Colors[colorScheme ?? "light"];
    const businessId = Array.isArray(id) ? id[0] : id;

    useEffect(() => {
        async function load() {
            const snap = await getDocs(
                collection(db, "reviews", businessId, "userReviews")
            );
            setReviews(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        }
        load();
    }, []);

    return (
        <ScrollView style={{ padding: 20, backgroundColor: theme.background }}>
            <Text style={{
                color: theme.onBackground,
                fontSize: 24,
                fontWeight: "700",
                marginBottom: 15,
            }}>
                Reviews
            </Text>

            {reviews.map((rev, i) => (
                <View key={i} style={{
                    borderWidth: 1,
                    borderColor: theme.outline,
                    borderRadius: 8,
                    padding: 12,
                    marginBottom: 12,
                }}>
                    <Text style={{ fontSize: 18, color: theme.primary }}>⭐ {rev.rating}/5</Text>
                    <Text style={{ marginTop: 5, color: theme.onSurfaceVariant }}>{rev.text}</Text>
                </View>
            ))}

            {reviews.length === 0 && (
                <Text style={{ color: theme.onSurfaceVariant, textAlign: "center" }}>
                    No reviews yet.
                </Text>
            )}
        </ScrollView>
    );
}
