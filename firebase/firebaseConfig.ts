import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
import {
  Auth,
  getAuth,
  initializeAuth,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import * as FirebaseAuth from 'firebase/auth';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? "",
  measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID ?? "",
};

const app = getApps().length ? getApps()[0]! : initializeApp(firebaseConfig);

let _db: ReturnType<typeof getFirestore> | undefined;

let authInstance: Auth;
try {
  authInstance = initializeAuth(app, {
    // Firebase's React Native runtime exports this function, but the umbrella
    // firebase package currently omits it from its default TypeScript surface.
    persistence: (FirebaseAuth as any).getReactNativePersistence(ReactNativeAsyncStorage),
  });
} catch {
  // Fast Refresh can evaluate this module after Auth has already initialized.
  authInstance = getAuth(app);
}
export const auth = authInstance;

export const db = (() => {
  if (_db) return _db;
  _db = getFirestore(app);
  return _db;
})();

export function listenToAuth(cb: (user: User | null) => void) {
  const unsub = onAuthStateChanged(auth, cb);
  return unsub;
}
