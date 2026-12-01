/** Open-Meteo WMO weather code -> emoji + plain English. */
export function describeCode(code: number | null | undefined): { icon: string; text: string } {
  const c = code ?? -1;
  if (c === 0) return { icon: "☀️", text: "Clear" };
  if (c <= 2) return { icon: "🌤️", text: "Mostly clear" };
  if (c === 3) return { icon: "☁️", text: "Overcast" };
  if (c === 45 || c === 48) return { icon: "🌫️", text: "Fog" };
  if (c >= 51 && c <= 55) return { icon: "🌦️", text: "Drizzle" };
  if (c === 56 || c === 57 || c === 66 || c === 67) return { icon: "🧊", text: "Freezing rain" };
  if (c >= 61 && c <= 65) return { icon: "🌧️", text: "Rain" };
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return { icon: "🌨️", text: "Snow" };
  if (c >= 80 && c <= 82) return { icon: "🌧️", text: "Showers" };
  if (c >= 95) return { icon: "⛈️", text: "Thunderstorm" };
  return { icon: "🌡️", text: "Mixed" };
}
