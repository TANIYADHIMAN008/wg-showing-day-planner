import { describe, expect, it } from "vitest";
import { rankSlots, scoreSlot, turnedBad } from "../src/lib/recommend";
import { torontoNow } from "../src/lib/time";
import { makeForecast } from "./fixtures";

const D = "2026-12-01";
const MORNING = new Date("2026-12-01T10:00:00Z"); // 5:00 AM in Toronto (EST, UTC-5)

describe("scoreSlot", () => {
  it("scores a mild dry calm day as great, with a plain-English reason", () => {
    const s = scoreSlot(makeForecast(D, () => ({ t: 18 })), D, 12)!;
    expect(s.score).toBeGreaterThanOrEqual(95);
    expect(s.rating).toBe("great");
    expect(s.reason).toBe("Dry, 18°C, light wind");
  });
  it("punishes rain by chance and amount", () => {
    const light = scoreSlot(makeForecast(D, () => ({ pop: 40 })), D, 12)!;
    const heavy = scoreSlot(makeForecast(D, () => ({ pop: 90, mm: 3, code: 63 })), D, 12)!;
    expect(light.score).toBeLessThan(85);
    expect(heavy.score).toBeLessThan(light.score);
    expect(heavy.rating).toBe("poor");
    expect(heavy.reason).toMatch(/90% chance of rain/);
  });
  it("treats thunderstorms and freezing rain as poor even at low probability", () => {
    expect(scoreSlot(makeForecast(D, () => ({ code: 95, pop: 30 })), D, 12)!.rating).toBe("poor");
    expect(scoreSlot(makeForecast(D, () => ({ code: 66, pop: 30, t: 0 })), D, 12)!.rating).toBe("poor");
  });
  it("penalizes cold and heat, and prefers feels-like over actual temperature", () => {
    const nice = scoreSlot(makeForecast(D, () => ({ t: 20 })), D, 12)!.score;
    expect(scoreSlot(makeForecast(D, () => ({ t: -8, feels: -15 })), D, 12)!.score).toBeLessThan(nice - 25);
    expect(scoreSlot(makeForecast(D, () => ({ t: 34, feels: 38 })), D, 12)!.score).toBeLessThan(nice - 25);
    expect(scoreSlot(makeForecast(D, () => ({ t: 10, feels: 4 })), D, 12)!.reason).toMatch(/10°C \(feels 4°C\)/);
  });
  it("penalizes strong gusts", () => {
    const calm = scoreSlot(makeForecast(D), D, 12)!;
    const gusty = scoreSlot(makeForecast(D, () => ({ gust: 60, wind: 35 })), D, 12)!;
    expect(gusty.score).toBeLessThan(calm.score - 10);
    expect(gusty.reason).toMatch(/strong gusts to 60 km\/h/);
  });
  it("penalizes slots after sunset (winter dusk) and says so", () => {
    const f = makeForecast(D, () => ({}), "16:45");
    const noon = scoreSlot(f, D, 12)!;
    const late = scoreSlot(f, D, 16)!;
    expect(late.score).toBeLessThan(noon.score - 15);
    expect(late.reason).toMatch(/sun sets at 4:45 PM/);
    expect(noon.reason).not.toMatch(/sun sets/);
  });
  it("never leaves 0-100 and tolerates null values from the API", () => {
    const f = makeForecast(D, () => ({ pop: 100, mm: 50, code: 99, t: -30, gust: 120 }));
    expect(scoreSlot(f, D, 12)!.score).toBe(0);
    const holes = makeForecast(D);
    holes.hourly.temperature_2m[12] = null;
    holes.hourly.precipitation_probability[13] = null;
    const s = scoreSlot(holes, D, 12)!;
    expect(Number.isFinite(s.score)).toBe(true);
  });
  it("returns null when the forecast has no data for that slot", () => {
    expect(scoreSlot(makeForecast(D), "2027-01-01", 12)).toBeNull();
  });
});

describe("rankSlots", () => {
  it("ranks best to worst and ties go to the earlier slot", () => {
    const f = makeForecast(D, (h) => (h >= 14 && h < 16 ? { pop: 80, mm: 2, code: 63 } : {}));
    const r = rankSlots(f, MORNING);
    expect(r).toHaveLength(4);
    expect(r[r.length - 1].start).toBe(14);
    expect(r.map((s) => s.score)).toEqual([...r.map((s) => s.score)].sort((a, b) => b - a));
    expect(r[0].start).toBe(10);
  });
  it("drops slots that already ended in Toronto time, but keeps the one in progress", () => {
    // 2026-12-01T19:30Z = 2:30 PM Toronto -> 10-12 and 12-2 are over, 2-4 is in progress, 4-6 upcoming.
    const r = rankSlots(makeForecast(D), new Date("2026-12-01T19:30:00Z"));
    expect(r.map((s) => s.start).sort()).toEqual([14, 16]);
  });
  it("returns an empty list when nothing is left", () => {
    expect(rankSlots(makeForecast(D), new Date("2026-12-02T03:00:00Z"))).toEqual([]);
  });
});

describe("torontoNow", () => {
  it("converts UTC to Toronto across the date line", () => {
    expect(torontoNow(new Date("2026-12-02T03:30:00Z"))).toEqual({ date: "2026-12-01", minutes: 22 * 60 + 30 }); // EST
    expect(torontoNow(new Date("2026-07-01T03:30:00Z"))).toEqual({ date: "2026-06-30", minutes: 23 * 60 + 30 }); // EDT
  });
});

describe("turnedBad", () => {
  it("flags a drop into poor", () => expect(turnedBad(85, 30).flagged).toBe(true));
  it("flags a large drop even if still fair", () => expect(turnedBad(95, 70).flagged).toBe(true));
  it("does not flag small changes, improvements, or an already-poor booking", () => {
    expect(turnedBad(85, 75).flagged).toBe(false);
    expect(turnedBad(50, 90).flagged).toBe(false);
    expect(turnedBad(30, 25).flagged).toBe(false);
  });
  it("does not flag when a score is unknown", () => {
    expect(turnedBad(null, 20).flagged).toBe(false);
    expect(turnedBad(80, null).flagged).toBe(false);
  });
});
