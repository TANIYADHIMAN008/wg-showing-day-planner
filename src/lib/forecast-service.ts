import { findCity } from "./cities";
import type { Forecast } from "./types";

export const TTL_MS = 60 * 60 * 1000; // Open-Meteo refreshes its models hourly; refreshing more often adds nothing.

export interface CacheStore {
  get(slug: string): Promise<{ payload: Forecast; fetchedAt: Date } | null>;
  set(slug: string, payload: Forecast, fetchedAt: Date): Promise<void>;
}
export type Fetcher = (lat: number, lon: number) => Promise<Forecast>;
export type ForecastResult = { forecast: Forecast; fetchedAt: string; stale: boolean };

export class ForecastUnavailable extends Error {}

export const openMeteoFetcher: Fetcher = async (lat, lon) => {
  const url =
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${lat}&longitude=${lon}` +
    "&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m" +
    "&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min,weather_code" +
    "&timezone=America%2FToronto&forecast_days=7";
  const res = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
  if (!res.ok) throw new Error(`Open-Meteo responded ${res.status}`);
  const j = await res.json();
  if (!Array.isArray(j?.hourly?.time) || !Array.isArray(j?.daily?.time)) throw new Error("Unexpected Open-Meteo response");
  return { hourly: j.hourly, daily: j.daily };
};

/**
 * Cache-first: fresh cache -> serve it (no Open-Meteo call). Stale/missing -> fetch and store.
 * If Open-Meteo fails, serve the stale copy (flagged stale) so the app keeps working; only fail when we have nothing.
 */
export async function getForecast(slug: string, deps: { cache: CacheStore; fetcher: Fetcher; now?: Date }): Promise<ForecastResult> {
  const city = findCity(slug);
  if (!city) throw new ForecastUnavailable("Unknown city");
  const now = deps.now ?? new Date();
  const cached = await deps.cache.get(slug).catch(() => null);
  if (cached && now.getTime() - cached.fetchedAt.getTime() < TTL_MS)
    return { forecast: cached.payload, fetchedAt: cached.fetchedAt.toISOString(), stale: false };
  try {
    const fresh = await deps.fetcher(city.lat, city.lon);
    await deps.cache.set(slug, fresh, now).catch((e) => console.error("cache write failed", e)); // a cache failure must not break the response
    return { forecast: fresh, fetchedAt: now.toISOString(), stale: false };
  } catch (e) {
    if (cached) return { forecast: cached.payload, fetchedAt: cached.fetchedAt.toISOString(), stale: true };
    throw new ForecastUnavailable(e instanceof Error ? e.message : "Weather service unavailable");
  }
}
