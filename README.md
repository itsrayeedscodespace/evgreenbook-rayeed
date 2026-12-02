# EV GreenBook

EV GreenBook is an Expo/React Native Android app for finding EV charging stations and nearby businesses. It uses Firebase Authentication and Firestore, Google Maps, openrouteservice, Open Charge Map, and Yelp.

## Prerequisites

- Node.js 24 LTS (see `.nvmrc`) and npm
- Visual Studio Code
- Android Studio with the Android SDK and an Android Virtual Device (AVD)
- A Firebase project

## Install and run on the Android emulator

1. Clone the repository and open its folder in VS Code.
2. In the VS Code terminal, install dependencies:

   ```powershell
   npm ci
   ```

3. Copy `.env.example` to `.env.local` and fill in the values described below:

   ```powershell
   Copy-Item .env.example .env.local
   ```

4. Open Android Studio. Go to **Tools > Device Manager**, create an Android Virtual Device if necessary, and start it. Leave the emulator running.
5. Back in the VS Code terminal, start Expo and clear its configuration cache:

   ```powershell
   npx expo start --clear
   ```

6. When Metro is ready, press `a` in the terminal to open the app on the running Android emulator.

If Expo Go cannot run a native feature, build and install the development app instead:

```powershell
npm run android
```

Then use `npx expo start --dev-client` on later runs. Make sure `adb devices` lists the emulator if Expo cannot find it.

## Create and configure Firebase

1. In the [Firebase Console](https://console.firebase.google.com/), create a project. Google Analytics is optional.
2. Open **Project settings > General**, select **Add app**, and register a **Web app**. The Expo JavaScript Firebase SDK uses this web configuration even when the app runs on Android.
3. Copy the values from the displayed `firebaseConfig` object into `.env.local`:

   ```dotenv
   EXPO_PUBLIC_FIREBASE_API_KEY=
   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
   EXPO_PUBLIC_FIREBASE_PROJECT_ID=
   EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=
   EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
   EXPO_PUBLIC_FIREBASE_APP_ID=
   EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID=
   ```

   `measurementId` is optional. Do not add quotes around the values.

4. In **Build > Authentication > Sign-in method**, enable **Email/Password**.
5. In **Build > Firestore Database**, create a database. Select the region carefully because it cannot be changed later.
6. Install and sign in to the Firebase CLI, select the new project, and deploy the included rules and indexes:

   ```powershell
   npm ci --global firebase-tools
   firebase login
   firebase use --add
   firebase deploy --only firestore:rules,firestore:indexes
   ```

   `firebase use --add` updates `.firebaserc`; do not leave `YOUR_FIREBASE_PROJECT_ID` there.

## API keys to create

Put these values only in `.env.local`. Restart Expo with `npx expo start --clear` after changing them.

- **Google Maps Platform:** create an Android key with **Maps SDK for Android** enabled. Restrict it to the Android package `com.integratedsolutions.greenbook` and the signing certificate SHA-1. Set `EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY`. An iOS key is only needed for iOS; enable **Maps SDK for iOS**, restrict it to the app bundle identifier, and set `EXPO_PUBLIC_GOOGLE_MAPS_IOS_KEY`.
- **openrouteservice:** create an API key in the openrouteservice dashboard and set `EXPO_PUBLIC_OPEN_ROUTE`.
- **Open Charge Map:** request an API key and set `EXPO_PUBLIC_OPENCHARGEMAP`.
- **Yelp Fusion:** create an app in Yelp Developers, copy its API key, and set `EXPO_PUBLIC_YELP_API_KEY`.
- **Firebase Web app:** use the seven Firebase values listed in the previous section. No Firebase Admin private key is needed to run the mobile app.

All variables beginning with `EXPO_PUBLIC_` are compiled into the client app and are visible to users. Restrict Google and Firebase access with platform restrictions, Firebase Authentication, Firestore Security Rules, quotas, and API restrictions. Yelp keys are normally intended for server-side use; for a production release, proxy Yelp requests through a protected backend rather than shipping the key in the app.

## Optional data import

The scripts under `scripts/greenbook` support cleaning, geocoding, reviewing, and uploading business data. See `scripts/greenbook/README.md`. Firebase Admin service-account JSON files are private credentials: never commit them, and rotate them immediately if exposed.

## Useful commands

```powershell
npm start          # Start Expo
npm run android    # Build/install the native Android development app
npm run web        # Run the web version
npm run lint       # Check source code
```

## Secret handling

`.env.local`, service-account JSON files, dependencies, Expo state, Android build output, and IDE settings are ignored by Git. Commit `.env.example`, but never commit populated credentials. If any previous key was committed or shared, blanking the local file is not enough: revoke or rotate that key in its provider dashboard.

## Maintenance checks

CI runs a clean install, lint, asset compatibility tests, a dependency audit, and both iOS and Android JavaScript bundle exports. These exports require no service credentials; they do not replace a native device build or Firebase/Maps integration testing. The existing web export is not supported because the app imports native Maps components.

```sh
npm ci --ignore-scripts
npm run lint
npm run test:assets
npm audit --audit-level=moderate
npx expo export --platform ios --max-workers 2
npx expo export --platform android --max-workers 2
```

Security overrides retain Expo SDK 54 while updating vulnerable transitive packages. Metro 0.83 calls image-size with file paths, while patched image-size 2 accepts bytes: `vendor/image-size-compat` reads those local build inputs and delegates parsing to the patched package. The root npm alias ensures that dependency is installed for npm's linked local package. Tests cover both path and byte inputs and reject invalid image data. The Firebase Admin major update applies only to the local data-import tools; no data upload is performed by CI.
