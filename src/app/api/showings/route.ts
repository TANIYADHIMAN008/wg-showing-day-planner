import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorJson, forecastFor } from "@/lib/api";
import { turnedBad } from "@/lib/recommend";
import { currentScore, validateShowing } from "@/lib/showings";
import { torontoNow } from "@/lib/time";
import type { Forecast } from "@/lib/types";

export const dynamic = "force-dynamic";
const COLS = "id,address,agent_name,city_slug,slot_date,slot_start,booked_score,booked_summary,created_at";

export async function GET() {
  try {
    const today = torontoNow();
    const { data, error } = await db().from("showings").select(COLS).gte("slot_date", today.date).order("slot_date").order("slot_start");
    if (error) throw new Error(error.message);
    // Drop today's slots that already ended.
    const upcoming = (data ?? []).filter((s) => s.slot_date > today.date || (s.slot_start + 2) * 60 > today.minutes);

    const forecasts = new Map<string, Forecast | null>();
    await Promise.all(
      [...new Set(upcoming.map((s) => s.city_slug))].map(async (slug) => {
        forecasts.set(slug, await forecastFor(slug).then((r) => r.forecast).catch(() => null)); // one city failing must not hide the rest
      }),
    );

    const showings = upcoming.map((s) => {
      const now = currentScore(forecasts.get(s.city_slug) ?? null, s.slot_date, s.slot_start);
      const flag = turnedBad(s.booked_score, now?.score ?? null);
      return { ...s, current: now, flagged: flag.flagged, flag_message: flag.message };
    });
    return NextResponse.json({ showings }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error(e);
    return errorJson(500, "internal_error", "Couldn't load saved showings. Please try again.");
  }
}

export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return errorJson(400, "invalid_json", "Invalid request."); }
  const v = validateShowing(body);
  if (!v.ok) return errorJson(422, "validation_error", "Please fix the highlighted fields.", v.errors);
  try {
    const f = await forecastFor(v.data.city_slug).then((r) => r.forecast).catch(() => null);
    const s = currentScore(f, v.data.slot_date, v.data.slot_start);
    const { data, error } = await db()
      .from("showings")
      .insert({ ...v.data, booked_score: s?.score ?? null, booked_summary: s?.reason ?? null })
      .select(COLS)
      .single();
    if (error) throw new Error(error.message);
    return NextResponse.json({ showing: data }, { status: 201 });
  } catch (e) {
    console.error(e);
    return errorJson(500, "internal_error", "Couldn't save the showing. Please try again.");
  }
}
