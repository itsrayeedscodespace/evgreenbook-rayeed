import { Stack } from "expo-router";
import Toast from "react-native-toast-message";
import { toastConfig } from "@/constants/toastConfig";
import { useColorScheme } from "react-native";
import { Colors } from "@/constants/theme";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useEffect } from "react";
import { clearPersistedApiCache } from "@/services/apiClient";

export default function RootLayout() {
    const theme = Colors[useColorScheme() ?? 'light'];

    useEffect(() => {
        // Remove legacy large API responses that could fill AsyncStorage.
        void clearPersistedApiCache();
    }, []);

    return (
        <SafeAreaProvider>
            <Stack>
                <Stack.Screen name="index" options={{ headerShown: false }} />
                <Stack.Screen name="signup" options={{ headerShown: false }} />
                <Stack.Screen name="forget" options={{
                    title: 'Reset Password',
                    headerStyle: { backgroundColor: theme.primary },
                    headerTitleStyle: { color: theme.onPrimary },
                }}
                />
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="recommend" options={{
                    title: 'Recommend a Business',
                    headerStyle: { backgroundColor: theme.primary },
                    headerTitleStyle: { color: theme.onPrimary },
                }}
                />
                <Stack.Screen name="review" options={{
                    title: 'Write a Review',
                    headerStyle: { backgroundColor: theme.primary },
                    headerTitleStyle: { color: theme.onPrimary },
                }}
                />
                <Stack.Screen name="saved_trips" options={{
                    title: 'Saved Trips',
                    headerStyle: { backgroundColor: theme.primary },
                    headerTitleStyle: { color: theme.onPrimary },
                }}
                />
                <Stack.Screen name="load_saved_trip" options={{
                    title: 'Saved Trip',
                    headerStyle: { backgroundColor: theme.primary },
                    headerTitleStyle: { color: theme.onPrimary },
                }}
                />
                <Stack.Screen
                    name="my_reviews"
                    options={{
                        title: "My Reviews",
                        headerStyle: { backgroundColor: theme.primary },
                        headerTitleStyle: { color: theme.onPrimary },
                    }}
                />

            </Stack>
            <Toast config={toastConfig} />
        </SafeAreaProvider>
    );
}
