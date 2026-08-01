import React from "react";
import { Text, View, StyleSheet, TouchableHighlight, Alert, useColorScheme } from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Strings } from '@/constants/strings';
import { auth } from '@/firebase/firebaseConfig';
import { signOut, getAuth, deleteUser } from "firebase/auth";
import { useRouter } from 'expo-router';
import Toast from "react-native-toast-message";
import { Colors } from "@/constants/theme";
import { clearNearbyChargersCache } from '@/services/nearbyChargersLogger';
import { clearNearbyBusinessesCache } from '@/services/nearbyBusinessesLogger';
export default function SettingsScreen() {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? "light"];
  const router = useRouter();

  const handleLogout = async () => {
    try {
      const uid = auth.currentUser?.uid;
      if (uid) {
        await clearNearbyChargersCache(uid);
        await clearNearbyBusinessesCache(uid);
      }
      await signOut(auth);
      Toast.show({
        type: 'success',
        text1: 'Successfully logged out!',
        position: 'bottom'
      });
      router.replace('/');
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Unknown error. Please try again later.',
        position: 'bottom'
      });
      console.log('Error signing out:', err.message);
    }
  };

  const deleteCurrentUser = async () => {
    const user = auth.currentUser;
    if (!user) {
      Alert.alert('Error', 'No user is signed in.');
      return;
    }

    try {
      await deleteUser(user);
      Toast.show({
        type: 'success',
        text1: 'Successfully deleted account!',
        position: 'bottom'
      });
      router.replace('/');
      // router.dismissAll();
    } catch (err: any) {
      // TODO: we should make this an actual reauthentication flow with a modal
      Toast.show({
        type: 'error',
        text1: err.code === 'auth/requires-recent-login' ?
          'Recent authentication required. Please re-sign in and try again.' :
          'Failed to delete account. Please try again later.'
      });
      console.log('Error when deleting account:', err.message)
    }
  };

  const createDeleteConfirmAlert = () =>
    Alert.alert(
      'Caution!',
      Strings.deleteAccountDialogText,
      [
        {
          text: 'Yes',
          onPress: deleteCurrentUser,
          style: 'destructive'
        },
        {
          text: "Cancel",
          onPress: () => { },
          style: 'cancel'
        }
      ],
      { cancelable: false }
    );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.section}>
        <View style={{ rowGap: 2 }}>
          <Text style={[styles.sectionHeaderText, { color: theme.onBackground }]}>
            Account Settings
          </Text>
          <View
            style={{
              borderBottomColor: theme.onBackground,
              borderBottomWidth: StyleSheet.hairlineWidth,
            }}
          />
        </View>

        <TouchableHighlight
          style={{ borderRadius: styles.iconButton.borderRadius }}
          underlayColor={theme.surfaceVariant}
          onPress={() => router.push("/my_reviews")}
        >
          <View
            style={[
              styles.iconButton,
              { borderColor: theme.onPrimaryContainer, backgroundColor: theme.primaryContainer }
            ]}
          >
            <Ionicons name={"star-outline"} color={theme.onPrimaryContainer} size={24} />
            <Text style={[styles.buttonText, { color: theme.onPrimaryContainer }]}>
              View My Reviews
            </Text>
          </View>
        </TouchableHighlight>


        <View style={styles.buttonContainer}>
          <TouchableHighlight
            style={{ borderRadius: styles.iconButton.borderRadius }}
            underlayColor={theme.surfaceVariant}
            onPress={handleLogout}
          >
            <View style={[styles.iconButton, { borderColor: theme.onPrimaryContainer, backgroundColor: theme.primaryContainer }]}>
              <Ionicons name={"log-out-outline"} color={theme.onPrimaryContainer} size={24} />
              <Text style={[styles.buttonText, { color: theme.onPrimaryContainer }]}>Log out</Text>
            </View>
          </TouchableHighlight>

          <TouchableHighlight
            style={{ borderRadius: styles.iconButton.borderRadius }}
            underlayColor={theme.surfaceVariant}
            onPress={createDeleteConfirmAlert}
          >
            <View style={[styles.iconButton, { borderColor: theme.onErrorContainer, backgroundColor: theme.errorContainer }]}>
              <Ionicons name={"trash-outline"} color={theme.onErrorContainer} size={24} />
              <Text style={[styles.buttonText, { color: theme.onErrorContainer }]}>Delete account</Text>
            </View>
          </TouchableHighlight>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 30,
    paddingVertical: 20,
    justifyContent: "flex-start",
    alignItems: "stretch",
    rowGap: 30,
  },
  section: {
    justifyContent: "flex-start",
    alignItems: "stretch",
    rowGap: 20,
  },
  sectionHeaderText: {
    fontSize: 16,
    fontFamily: "sans-serif",
    textAlign: "left",
  },
  buttonContainer: {
    margin: 4,
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "center",
    columnGap: 20,
  },
  iconButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    columnGap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 0.5,
  },
  buttonText: {
    fontSize: 16,
    fontFamily: "sans-serif",
    textAlign: "center",
  },
});
