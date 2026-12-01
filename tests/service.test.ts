import { describe, expect, it, vi } from "vitest";
import { ForecastUnavailable, getForecast, TTL_MS, type CacheStore } from "../src/lib/forecast-service";
import { validateShowing } from "../src/lib/showings";
import { makeForecast } from "./fixtures";

const NOW = new Date("2026-12-01T15:00:00Z"); // 10:00 AM Toronto
const memCache = (seed?: { at: Date }): CacheStore & { writes: number } => {
  let entry = seed ? { payload: makeForecast("old"), fetchedAt: seed.at } : null;
  return {
    writes: 0,
    async get() { return entry; },
    async set(_s, payload, fetchedAt) { this.writes++; entry = { payload, fetchedAt }; },
  };
};

describe("forecast cache", () => {
  it("serves a fresh cache without calling Open-Meteo", async () => {
    const fetcher = vi.fn();
    const r = await getForecast("brampton", { cache: memCache({ at: new Date(NOW.getTime() - TTL_MS / 2) }), fetcher, now: NOW });
    expect(fetcher).not.toHaveBeenCalled();
    expect(r.stale).toBe(false);
  });
  it("refetches and stores when the cache is empty or expired", async () => {
    const fetcher = vi.fn(async () => makeForecast());
    const cache = memCache({ at: new Date(NOW.getTime() - TTL_MS - 1) });
    const r = await getForecast("toronto", { cache, fetcher, now: NOW });
    expect(fetcher).toHaveBeenCalledOnce();
    expect(cache.writes).toBe(1);
    expect(r.fetchedAt).toBe(NOW.toISOString());
    const empty = memCache();
    await getForecast("toronto", { cache: empty, fetcher, now: NOW });
    expect(empty.writes).toBe(1);
  });
  it("falls back to the stale copy (flagged) when Open-Meteo is down", async () => {
    const fetcher = vi.fn(async () => { throw new Error("timeout"); });
    const r = await getForecast("milton", { cache: memCache({ at: new Date(NOW.getTime() - 5 * TTL_MS) }), fetcher, now: NOW });
    expect(r.stale).toBe(true);
  });
  it("throws a friendly error only when there is nothing to serve", async () => {
    const fetcher = async () => { throw new Error("down"); };
    await expect(getForecast("milton", { cache: memCache(), fetcher, now: NOW })).rejects.toBeInstanceOf(ForecastUnavailable);
    await expect(getForecast("atlantis", { cache: memCache(), fetcher, now: NOW })).rejects.toBeInstanceOf(ForecastUnavailable);
  });
  it("still answers when the cache write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const cache: CacheStore = { get: async () => null, set: async () => { throw new Error("db down"); } };
    const r = await getForecast("oakville", { cache, fetcher: async () => makeForecast(), now: NOW });
    expect(r.stale).toBe(false);
  });
});

describe("validateShowing", () => {
  const good = { address: "12 Maple Ave", agent_name: "Priya", city_slug: "brampton", slot_date: "2026-12-03", slot_start: 14 };
  it("accepts a valid future slot", () => expect(validateShowing(good, NOW).ok).toBe(true));
  it("rejects bad fields with per-field messages", () => {
    const r = validateShowing({ address: "", agent_name: "", city_slug: "paris", slot_date: "nope", slot_start: 9 }, NOW);
    expect(!r.ok && Object.keys(r.errors).sort()).toEqual(["address", "agent_name", "city_slug", "slot_date", "slot_start"]);
  });
  it("rejects past dates, dates beyond the 7-day forecast, and slots already over today", () => {
    expect(validateShowing({ ...good, slot_date: "2026-11-30" }, NOW).ok).toBe(false);
    expect(validateShowing({ ...good, slot_date: "2026-12-08" }, NOW).ok).toBe(false);
    expect(validateShowing({ ...good, slot_date: "2026-12-07" }, NOW).ok).toBe(true);
    const lateAfternoon = new Date("2026-12-01T20:00:00Z"); // 3 PM Toronto
    expect(validateShowing({ ...good, slot_date: "2026-12-01", slot_start: 10 }, lateAfternoon).ok).toBe(false);
    expect(validateShowing({ ...good, slot_date: "2026-12-01", slot_start: 14 }, lateAfternoon).ok).toBe(true);
  });
  it("handles junk bodies", () => {
    expect(validateShowing(null, NOW).ok).toBe(false);
    expect(validateShowing("x", NOW).ok).toBe(false);
  });
});
