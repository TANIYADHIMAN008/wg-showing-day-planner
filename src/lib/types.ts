// Shape of the Open-Meteo data we store and use. All times are Toronto wall-clock strings ("2026-12-01T14:00").
export type Hourly = {
  time: string[];
  temperature_2m: (number | null)[];
  apparent_temperature: (number | null)[];
  precipitation_probability: (number | null)[];
  precipitation: (number | null)[];
  weather_code: (number | null)[];
  cloud_cover: (number | null)[];
  wind_speed_10m: (number | null)[];
  wind_gusts_10m: (number | null)[];
};
export type Daily = {
  time: string[];
  sunrise: string[];
  sunset: string[];
  temperature_2m_max: (number | null)[];
  temperature_2m_min: (number | null)[];
  weather_code: (number | null)[];
};
export type Forecast = { hourly: Hourly; daily: Daily };

export type Rating = "great" | "good" | "fair" | "poor";
export type SlotScore = {
  date: string; // YYYY-MM-DD (Toronto)
  start: number; // 10, 12, 14, 16
  label: string; // "10 AM–12 PM"
  score: number; // 0-100
  rating: Rating;
  reason: string;
};
