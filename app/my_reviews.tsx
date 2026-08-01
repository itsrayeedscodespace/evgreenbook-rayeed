import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, StyleSheet, useColorScheme } from "react-native";
import { db, auth } from "@/firebase/firebaseConfig";
import { collection, getDocs } from "firebase/firestore";
import { Colors } from "@/constants/theme";
import Ionicons from "@expo/vector-icons/Ionicons";

export default function MyReviewsScreen() {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? "light"];

  const [reviews, setReviews] = useState<any[]>([]);
  const uid = auth.currentUser?.uid;

  useEffect(() => {
    async function load() {
      if (!uid) return;

      const snap = await getDocs(collection(db, "user_reviews", uid, "reviews"));
      const items = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setReviews(items);
    }
    load();
  }, [uid]);

  return (
    <ScrollView style={{ flex: 1, padding: 20, backgroundColor: theme.background }}>
      <Text
        style={{
          color: theme.onBackground,
          fontSize: 24,
          fontWeight: "700",
          marginBottom: 20,
        }}
      >
        My Reviews
      </Text>

      {reviews.map((rev) => (
        <View
          key={rev.id}
          style={{
            borderWidth: 1,
            borderColor: theme.outline,
            backgroundColor: theme.surfaceContainerLow,
            padding: 14,
            borderRadius: 10,
            marginBottom: 16,
          }}
        >
          <Text
            style={{
              color: theme.onBackground,
              fontSize: 18,
              fontWeight: "600",
              marginBottom: 4,
            }}
          >
            {rev.businessName ?? rev.id}
          </Text>

          {/* Star rating */}
          <View style={{ flexDirection: "row", marginBottom: 6 }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <Ionicons
                key={i}
                name={i <= rev.rating ? "star" : "star-outline"}
                size={20}
                color={theme.primary}
              />
            ))}
          </View>

          <Text style={{ color: theme.onSurfaceVariant }}>{rev.text}</Text>
        </View>
      ))}

      {reviews.length === 0 && (
        <Text style={{ textAlign: "center", color: theme.onSurfaceVariant }}>
          You haven&apos;t written any reviews yet.
        </Text>
      )}
    </ScrollView>
  );
}
