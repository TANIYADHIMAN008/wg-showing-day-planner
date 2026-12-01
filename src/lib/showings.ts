import { findCity } from "./cities";
import { SLOT_STARTS, scoreSlot } from "./recommend";
import { torontoNow } from "./time";
import type { Forecast } from "./types";

export type NewShowing = { address: string; agent_name: string; city_slug: string; slot_date: string; slot_start: number };

/** Validates a showing request. A slot must be in the future and inside the 7-day forecast window. */
export function validateShowing(body: unknown, now: Date = new Date()): { ok: true; data: NewShowing } | { ok: false; errors: Record<string, string> } {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const errors: Record<string, string> = {};
  const address = typeof b.address === "string" ? b.address.trim().replace(/\s+/g, " ") : "";
  const agent_name = typeof b.agent_name === "string" ? b.agent_name.trim().replace(/\s+/g, " ") : "";
  const city_slug = typeof b.city_slug === "string" ? b.city_slug : "";
  const slot_date = typeof b.slot_date === "string" ? b.slot_date : "";
  const slot_start = Number(b.slot_start);

  if (address.length < 3 || address.length > 200) errors.address = "Enter the property address (3–200 characters).";
  if (!agent_name || agent_name.length > 80) errors.agent_name = "Enter the agent's name.";
  if (!findCity(city_slug)) errors.city_slug = "Pick a city.";
  if (!(SLOT_STARTS as readonly number[]).includes(slot_start)) errors.slot_start = "Pick a time slot.";

  const today = torontoNow(now);
  const last = new Date(`${today.date}T12:00:00Z`);
  last.setUTCDate(last.getUTCDate() + 6);
  const lastDate = last.toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(slot_date) || Number.isNaN(Date.parse(slot_date))) errors.slot_date = "Pick a date.";
  else if (slot_date < today.date || slot_date > lastDate) errors.slot_date = "Pick a date within the next 7 days.";
  else if (!errors.slot_start && slot_date === today.date && (slot_start + 2) * 60 <= today.minutes) errors.slot_start = "That time slot has already passed today.";

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, data: { address, agent_name, city_slug, slot_date, slot_start } };
}

export const currentScore = (f: Forecast | null, date: string, start: number) => (f ? scoreSlot(f, date, start) : null);
