import { NextResponse } from "next/server";
import { supabaseCache } from "./db";
import { getForecast, ForecastUnavailable, openMeteoFetcher } from "./forecast-service";

export const forecastFor = (slug: string) => getForecast(slug, { cache: supabaseCache, fetcher: openMeteoFetcher });
export const errorJson = (status: number, code: string, message: string, details?: unknown) =>
  NextResponse.json({ error: { code, message, details } }, { status, headers: { "cache-control": "no-store" } });
export { ForecastUnavailable };
