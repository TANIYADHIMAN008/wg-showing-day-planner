import type { Forecast, Rating, SlotScore } from "./types";
import { clockLabel, slotLabel, torontoNow } from "./time";

export const SLOT_STARTS = [10, 12, 14, 16] as const; // 10-12, 12-2, 2-4, 4-6 (each slot is 2 hours)

/**
 * What makes a slot good for a showing? Start at 100 and subtract for things that hurt turnout or the home:
 *   rain/snow chance   up to -50   (people cancel; wet shoes on floors)
 *   rain/snow amount   up to -30   (steady rain matters more than a 40% chance of a sprinkle)
 *   severe conditions  up to -55   (thunderstorm, freezing rain, snow, fog)
 *   uncomfortable temp up to -30   (feels-like outside 15-24°C; heat counts double vs cold per degree)
 *   strong gusts       up to -20   (doors, signs, standing outside, exterior photos)
 *   after sunset       up to -30   (dark exteriors look bad and feel unsafe; matters in Nov-Feb)
 *   heavy overcast     -4          (flat light for photos)
 * Rating: 80+ great, 60-79 good, 40-59 fair, below 40 poor.
 */
export const rate = (s: number): Rating => (s >= 80 ? "great" : s >= 60 ? "good" : s >= 40 ? "fair" : "poor");

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const nums = (a: (number | null | undefined)[]) => a.filter((x): x is number => typeof x === "number" && Number.isFinite(x));
const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const pad = (n: number) => String(n).padStart(2, "0");

const THUNDER = (c: number) => c >= 95 && c <= 99;
const FREEZING = (c: number) => [56, 57, 66, 67].includes(c);
const SNOW = (c: number) => (c >= 71 && c <= 77) || c === 85 || c === 86;
const FOG = (c: number) => c === 45 || c === 48;
const WET = (c: number) => (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || THUNDER(c);

export function scoreSlot(f: Forecast, date: string, start: number): SlotScore | null {
  const idx = new Map(f.hourly.time.map((t, i) => [t, i]));
  const rows = [start, start + 1]
    .map((h) => idx.get(`${date}T${pad(h)}:00`))
    .filter((i): i is number => i !== undefined);
  if (!rows.length) return null;
  const pick = (a: (number | null)[]) => nums(rows.map((i) => a[i]));

  const temp = avg(pick(f.hourly.temperature_2m));
  const feels = avg(pick(f.hourly.apparent_temperature)) || temp;
  const pop = Math.max(0, ...pick(f.hourly.precipitation_probability));
  const mm = pick(f.hourly.precipitation).reduce((s, x) => s + x, 0);
  const gust = Math.max(0, ...pick(f.hourly.wind_gusts_10m));
  const wind = avg(pick(f.hourly.wind_speed_10m));
  const cloud = avg(pick(f.hourly.cloud_cover));
  const codes = pick(f.hourly.weather_code);

  let score = 100;
  score -= pop * 0.5;
  score -= clamp(mm * 15, 0, 30);
  const thunder = codes.some(THUNDER), freezing = codes.some(FREEZING), snow = codes.some(SNOW), fog = codes.some(FOG);
  score -= thunder ? 55 : freezing ? 35 : snow ? 25 : fog ? 15 : 0;
  score -= feels < 15 ? clamp((15 - feels) * 1.2, 0, 30) : feels > 24 ? clamp((feels - 24) * 2, 0, 30) : 0;
  score -= gust > 30 ? clamp((gust - 30) * 0.6, 0, 20) : 0;
  score -= cloud > 85 ? 4 : 0;

  // Daylight: share of the 2-hour slot that falls after sunset.
  const di = f.daily.time.indexOf(date);
  let dark = 0;
  let sunsetText = "";
  if (di >= 0 && f.daily.sunset[di]) {
    const sunsetMin = Number(f.daily.sunset[di].slice(11, 13)) * 60 + Number(f.daily.sunset[di].slice(14, 16));
    dark = clamp((start * 60 + 120 - sunsetMin) / 120, 0, 1);
    if (dark > 0) sunsetText = `sun sets at ${clockLabel(f.daily.sunset[di])}`;
  }
  score -= dark * 30;

  const final = Math.round(clamp(score, 0, 100));
  const wet = codes.some(WET) || mm >= 0.2;
  const precipWord = snow ? "snow" : "rain";
  const parts: string[] = [];
  if (thunder) parts.push("Thunderstorms likely");
  else if (freezing) parts.push("Freezing rain risk");
  else if (snow) parts.push(`Snow, ${Math.max(pop, 50)}% chance`);
  else if (fog) parts.push("Foggy");
  else if (pop >= 20 || wet) parts.push(`${Math.round(pop)}% chance of ${precipWord}${mm >= 1 ? ` (${mm.toFixed(1)} mm)` : ""}`);
  else parts.push("Dry");
  const t = Math.round(temp);
  parts.push(Math.abs(feels - temp) >= 3 ? `${t}°C (feels ${Math.round(feels)}°C)` : `${t}°C`);
  parts.push(gust >= 45 ? `strong gusts to ${Math.round(gust)} km/h` : wind >= 25 || gust >= 30 ? "windy" : wind >= 15 ? "breezy" : "light wind");
  if (sunsetText) parts.push(sunsetText);

  return { date, start, label: slotLabel(start), score: final, rating: rate(final), reason: parts.join(", ") };
}

/** Every remaining daytime slot in the forecast, best first. Slots that already ended (Toronto time) are dropped. */
export function rankSlots(f: Forecast, now: Date = new Date()): SlotScore[] {
  const today = torontoNow(now);
  const out: SlotScore[] = [];
  for (const date of f.daily.time) {
    for (const start of SLOT_STARTS) {
      if (date < today.date || (date === today.date && (start + 2) * 60 <= today.minutes)) continue;
      const s = scoreSlot(f, date, start);
      if (s) out.push(s);
    }
  }
  // Best score first; ties go to the earlier date, then the earlier slot.
  return out.sort((a, b) => b.score - a.score || a.date.localeCompare(b.date) || a.start - b.start);
}

/** Has a booked slot's forecast turned bad since it was booked? */
export function turnedBad(bookedScore: number | null, current: number | null): { flagged: boolean; message: string } {
  if (bookedScore === null || current === null) return { flagged: false, message: "" };
  if (current < 40 && bookedScore >= 40) return { flagged: true, message: "Forecast is now poor for this showing. Consider rescheduling." };
  if (bookedScore - current >= 20) return { flagged: true, message: `Forecast got worse since booking (${bookedScore} → ${current}).` };
  return { flagged: false, message: "" };
}
