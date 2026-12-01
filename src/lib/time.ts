export const TZ = "America/Toronto";

/** Current date and minutes-since-midnight in Toronto, regardless of the server's or browser's timezone. */
export function torontoNow(now: Date = new Date()): { date: string; minutes: number } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

/** "2026-12-01" -> "Tue, Dec 1". Anchored to UTC so the browser's timezone can never shift the day. */
export function formatDate(date: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) {
  return new Intl.DateTimeFormat("en-CA", { ...opts, timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
}

export function hour12(h: number) {
  return `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;
}
export const slotLabel = (start: number) => `${hour12(start)}–${hour12(start + 2)}`;

/** "2026-12-01T16:45" -> "4:45 PM" */
export function clockLabel(iso: string) {
  const [h, m] = iso.slice(11, 16).split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
