import { createClient } from "@supabase/supabase-js";
import type { CacheStore } from "./forecast-service";

// Server-only. SUPABASE_SERVICE_ROLE_KEY has full access and is never sent to the browser.
export function db() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const supabaseCache: CacheStore = {
  async get(slug) {
    const { data, error } = await db().from("forecast_cache").select("payload,fetched_at").eq("city_slug", slug).maybeSingle();
    if (error || !data) return null;
    return { payload: data.payload, fetchedAt: new Date(data.fetched_at) };
  },
  async set(slug, payload, fetchedAt) {
    const { error } = await db().from("forecast_cache").upsert({ city_slug: slug, payload, fetched_at: fetchedAt.toISOString() });
    if (error) throw new Error(error.message);
  },
};
