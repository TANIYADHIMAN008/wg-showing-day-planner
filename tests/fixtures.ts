import type { Forecast } from "../src/lib/types";

type Hour = Partial<{ t: number; feels: number; pop: number; mm: number; code: number; cloud: number; wind: number; gust: number }>;
/** Builds a 1-day forecast for `date`; every hour defaults to a pleasant 20°C dry day. `over(hour)` overrides per hour. */
export function makeForecast(date = "2026-12-01", over: (h: number) => Hour = () => ({}), sunset = "18:30"): Forecast {
  const hrs = Array.from({ length: 24 }, (_, h) => h);
  const col = <K extends keyof Hour>(k: K, d: number) => hrs.map((h) => over(h)[k] ?? d);
  return {
    hourly: {
      time: hrs.map((h) => `${date}T${String(h).padStart(2, "0")}:00`),
      temperature_2m: col("t", 20),
      apparent_temperature: hrs.map((h) => over(h).feels ?? over(h).t ?? 20),
      precipitation_probability: col("pop", 0),
      precipitation: col("mm", 0),
      weather_code: col("code", 1),
      cloud_cover: col("cloud", 30),
      wind_speed_10m: col("wind", 8),
      wind_gusts_10m: col("gust", 12),
    },
    daily: { time: [date], sunrise: [`${date}T07:00`], sunset: [`${date}T${sunset}`], temperature_2m_max: [22], temperature_2m_min: [12], weather_code: [1] },
  };
}
