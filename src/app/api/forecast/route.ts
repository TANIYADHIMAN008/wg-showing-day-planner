import { NextResponse } from "next/server";
import { findCity } from "@/lib/cities";
import { errorJson, forecastFor, ForecastUnavailable } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const city = new URL(req.url).searchParams.get("city") ?? "";
  if (!findCity(city)) return errorJson(400, "unknown_city", "Pick one of the listed cities.");
  try {
    const r = await forecastFor(city);
    // Edge/browser may reuse the answer briefly; the real freshness rule lives in the Supabase cache (60 min).
    return NextResponse.json({ city, ...r }, { headers: { "cache-control": "public, s-maxage=300, stale-while-revalidate=600" } });
  } catch (e) {
    if (e instanceof ForecastUnavailable) return errorJson(502, "weather_unavailable", "The weather service isn't responding right now.");
    console.error(e);
    return errorJson(500, "internal_error", "Something went wrong. Please try again.");
  }
}
