import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, useColorScheme } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Colors } from "@/constants/theme";
import { submitReview } from "@/services/reviewLogger";
import Toast from "react-native-toast-message";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";

export default function ReviewScreen() {
    const { id, name } = useLocalSearchParams();
    const colorScheme = useColorScheme();
    const theme = Colors[colorScheme ?? "light"];

    const [rating, setRating] = useState(0);
    const [reviewText, setReviewText] = useState("");

    const setStar = (n: number) => {
        if (n < 1) setRating(1);
        else if (n > 5) setRating(5);
        else setRating(n);
    };
    const router = useRouter();

    const businessName = Array.isArray(name) ? name[0] : name;
    return (
        <View style={[styles.container, { backgroundColor: theme.background }]}>
            <Text style={[styles.title, { color: theme.onBackground }]}>
                Write a Review
            </Text>

            <Text style={[styles.subtitle, { color: theme.onSurfaceVariant }]}>
                {name}
            </Text>

            <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity key={star} onPress={() => setStar(star)}>
                        <Ionicons
                            name={star <= rating ? "star" : "star-outline"}
                            size={40}
                            color={theme.primary}
                            style={styles.starIcon}
                        />
                    </TouchableOpacity>
                ))}
            </View>

            <TextInput
                style={[
                    styles.input,
                    { backgroundColor: theme.surfaceContainerHigh, color: theme.onSurface }
                ]}
                placeholder="Write your review..."
                placeholderTextColor={theme.onSurfaceVariant}
                multiline
                numberOfLines={6}
                value={reviewText}
                onChangeText={setReviewText}
            />

            <TouchableOpacity
                style={[styles.submitButton, { backgroundColor: theme.primary }]}
                onPress={async () => {
                    const success = await submitReview({
                        businessId: id as string,
                        rating,
                        reviewText,
                        name: businessName,
                    });

                    if (success) {
                        Toast.show({
                            type: "success",
                            text1: "Review saved!",
                            position: "bottom",
                        });

                        router.back();
                    }
                }}
            >
                <Text style={[styles.submitButtonText, { color: theme.onPrimary }]}>
                    Submit Review
                </Text>
            </TouchableOpacity>

        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 20,
        gap: 20,
    },
    title: {
        fontSize: 28,
        fontWeight: "bold",
    },
    subtitle: {
        fontSize: 18,
    },
    starsRow: {
        flexDirection: "row",
        justifyContent: "center",
        gap: 10,
    },
    starIcon: {
        marginHorizontal: 4,
    },
    input: {
        width: "100%",
        minHeight: 140,
        borderRadius: 8,
        padding: 12,
        fontSize: 16,
        borderWidth: 1,
        borderColor: "#ccc",
        textAlignVertical: "top",
    },
    submitButton: {
        width: "100%",
        paddingVertical: 15,
        borderRadius: 8,
        alignItems: "center",
    },
    submitButtonText: {
        fontSize: 18,
        fontWeight: "600",
    },
});
