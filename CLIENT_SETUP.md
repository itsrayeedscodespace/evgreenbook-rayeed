# Client-only setup (Firebase Spark)

Create `.env.local` from `.env.example` and replace every placeholder:

```powershell
Copy-Item .env.example .env.local
notepad .env.local
npx expo start --clear
```

Required variables:

- `EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY`: Maps SDK key restricted to Android
  package `com.integratedsolutions.greenbook` and the signing SHA-1.
- `EXPO_PUBLIC_GOOGLE_MAPS_IOS_KEY`: Maps SDK key restricted to the iOS bundle.
- `EXPO_PUBLIC_OPEN_ROUTE`: OpenRouteService key used for autocomplete,
  geocoding, and routing.
- `EXPO_PUBLIC_OPENCHARGEMAP`: Open Charge Map application key.
- `EXPO_PUBLIC_YELP_API_KEY`: Yelp Places/Fusion API key.

These provider keys are compiled into the application and can be extracted.
Use provider-side restrictions and the lowest possible quotas. There is no
OpenAI key and no Cloud Functions deployment.

Firebase Authentication and the named `greenbook` Firestore database remain.
The repository's `firestore.rules` and `firestore.indexes.json` can be deployed
on Spark with Firebase CLI if policy/index changes are needed.
