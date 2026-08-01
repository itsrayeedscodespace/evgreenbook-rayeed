import Constants from "expo-constants";

type ApiKeys = { openRoute?: string; openChargeMap?: string; yelp?: string };
const configured = (Constants.expoConfig?.extra?.apiKeys ?? {}) as ApiKeys;

export const apiKeys = {
  openRoute: configured.openRoute ?? process.env.EXPO_PUBLIC_OPEN_ROUTE ?? "",
  openChargeMap: configured.openChargeMap ?? process.env.EXPO_PUBLIC_OPENCHARGEMAP ?? "",
  yelp: configured.yelp ?? process.env.EXPO_PUBLIC_YELP_API_KEY ?? "",
};

export function requireApiKey(key: keyof typeof apiKeys, label: string) {
  const value = apiKeys[key];
  if (!value) throw new ApiConfigurationError(`${label} is not configured. Add it to .env.local and restart Expo with --clear.`);
  return value;
}

export class ApiConfigurationError extends Error {}
