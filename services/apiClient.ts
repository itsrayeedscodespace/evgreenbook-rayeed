import AsyncStorage from "@react-native-async-storage/async-storage";

export class ExternalApiError extends Error {
  constructor(message: string, public status?: number, public provider?: string) { super(message); }
}

type Options = RequestInit & { provider: string; cacheKey?: string; ttlMs?: number; minIntervalMs?: number; timeoutMs?: number };
const inFlight = new Map<string, Promise<any>>();
const lastRequest = new Map<string, number>();
const MAX_PERSISTED_CACHE_BYTES = 150_000;

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
function friendlyStatus(status: number, provider: string, detail?: string) {
  if (status === 401) return `${provider} rejected the API key. Check .env.local.`;
  if (status === 403) return `${provider} denied this request. Check key restrictions and API access.`;
  if (status === 429) return `${provider} quota is temporarily exhausted. Try again later.`;
  if (detail) return `${provider}: ${detail}`;
  return `${provider} request failed (${status}).`;
}

async function responseDetail(response: Response) {
  try {
    const text = await response.text();
    if (!text) return undefined;
    const body = JSON.parse(text);
    const detail = body?.error?.description ?? body?.error?.message ?? body?.error ?? body?.message;
    return typeof detail === "string" ? detail.slice(0, 300) : undefined;
  } catch {
    return undefined;
  }
}

async function cached<T>(key: string, ttlMs: number): Promise<T | null> {
  try { const raw = await AsyncStorage.getItem(`api-cache:${key}`); if (!raw) return null; const item = JSON.parse(raw); return Date.now() - item.savedAt <= ttlMs ? item.value : null; }
  catch { return null; }
}

async function saveCached(key: string, value: unknown) {
  try {
    const serialized = JSON.stringify({ savedAt: Date.now(), value });
    // Large map/provider responses can exhaust AsyncStorage's SQLite file.
    // They still work for the current request; we simply skip persistence.
    if (serialized.length > MAX_PERSISTED_CACHE_BYTES) return;
    await AsyncStorage.setItem(`api-cache:${key}`, serialized);
  } catch (error) {
    // Caching is an optimization. A full/unavailable device database must not
    // turn a successful provider response into an application failure.
    console.warn("API response could not be cached; continuing with live data", error);
  }
}

export async function clearPersistedApiCache() {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter(key => key.startsWith("api-cache:"));
    if (keys.length) await AsyncStorage.multiRemove(keys);
  } catch (error) {
    console.warn("Old API cache could not be cleared", error);
  }
}

export async function fetchJson<T>(url: string, options: Options): Promise<T> {
  const requestKey = options.cacheKey ?? `${options.method ?? "GET"}:${url}:${String(options.body ?? "")}`;
  if (options.cacheKey && options.ttlMs) { const hit = await cached<T>(requestKey, options.ttlMs); if (hit != null) return hit; }
  const existing = inFlight.get(requestKey); if (existing) return existing as Promise<T>;
  const task = (async () => {
    const interval = options.minIntervalMs ?? 0;
    const previous = lastRequest.get(options.provider) ?? 0;
    if (interval && Date.now() - previous < interval) await wait(interval - (Date.now() - previous));
    lastRequest.set(options.provider, Date.now());
    let attempt = 0;
    while (true) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 15000);
      try {
        const response = await fetch(url, { ...options, signal: controller.signal });
        if (!response.ok) {
          if (response.status === 429 && attempt++ === 0) { await wait(Math.min(Number(response.headers.get("retry-after") ?? 2) * 1000, 5000)); continue; }
          const detail = await responseDetail(response);
          throw new ExternalApiError(friendlyStatus(response.status, options.provider, detail), response.status, options.provider);
        }
        const value = await response.json() as T;
        if (options.cacheKey && options.ttlMs) await saveCached(requestKey, value);
        return value;
      } catch (error: any) {
        if (error instanceof ExternalApiError) throw error;
        if (attempt++ === 0) { await wait(750); continue; }
        if (error?.name === "AbortError") throw new ExternalApiError(`${options.provider} timed out. Check your connection and try again.`, undefined, options.provider);
        throw new ExternalApiError(`${options.provider} is unavailable. Check your network and try again.`, undefined, options.provider);
      } finally { clearTimeout(timer); }
    }
  })();
  inFlight.set(requestKey, task);
  try { return await task; } finally { inFlight.delete(requestKey); }
}

export function apiErrorMessage(error: unknown, fallback: string) { return error instanceof Error ? error.message : fallback; }
