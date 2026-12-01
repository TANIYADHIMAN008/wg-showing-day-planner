"use client";
import { useCallback, useEffect, useState } from "react";
import Planner from "@/components/Planner";
import Saved from "@/components/Saved";
import SaveSheet from "@/components/SaveSheet";
import { ago, ErrorBox, Skeleton } from "@/components/ui";
import { CITIES } from "@/lib/cities";
import type { Forecast, SlotScore } from "@/lib/types";

type Data = { forecast: Forecast; fetchedAt: string; stale: boolean };

export default function Home() {
  const [city, setCity] = useState<string>("brampton");
  const [tab, setTab] = useState<"plan" | "saved">("plan");
  const [state, setState] = useState<{ status: "loading" | "ok" | "error"; data: Data | null; message: string }>({ status: "loading", data: null, message: "" });
  const [sheet, setSheet] = useState<{ date: string; start: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [count, setCount] = useState({ n: 0, flagged: 0 });
  const [toast, setToast] = useState("");
  const cityName = CITIES.find((c) => c.slug === city)!.name;

  const load = useCallback(async (slug: string, keep: Data | null) => {
    setState({ status: "loading", data: keep, message: "" });
    try {
      const res = await fetch(`/api/forecast?city=${slug}`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error?.message ?? "");
      setState({ status: "ok", data: body, message: "" });
    } catch (e) {
      setState({ status: "error", data: keep, message: e instanceof Error && e.message ? e.message : "We couldn't reach the weather service." });
    }
  }, []);
  useEffect(() => { load(city, null); }, [city, load]);

  const onCount = useCallback((n: number, flagged: number) => setCount({ n, flagged }), []);
  const openSheet = (s: SlotScore) => { setSheet({ date: s.date, start: s.start }); setOpen(true); };
  const { status, data, message } = state;

  return (
    <main className="app">
      <header className="top">
        <h1>Showing Day Planner</h1>
        <p className="muted">Find the best day and time for a showing or open house. Times are Toronto time.</p>
      </header>

      <nav className="tabs" aria-label="Sections">
        <button className={tab === "plan" ? "on" : ""} onClick={() => setTab("plan")} aria-current={tab === "plan"}>Plan</button>
        <button className={tab === "saved" ? "on" : ""} onClick={() => setTab("saved")} aria-current={tab === "saved"}>
          Saved{count.n ? ` (${count.n})` : ""}{count.flagged ? <span className="dot" aria-label={`${count.flagged} need attention`} /> : null}
        </button>
      </nav>

      {toast && <div className="toast" role="status">{toast}</div>}

      {tab === "plan" && (
        <>
          <div className="cities" role="radiogroup" aria-label="City">
            {CITIES.map((c) => (
              <button key={c.slug} role="radio" aria-checked={c.slug === city} className={c.slug === city ? "chip on" : "chip"} onClick={() => setCity(c.slug)}>{c.name}</button>
            ))}
          </div>

          {status === "loading" && !data && <Skeleton rows={4} />}
          {status === "error" && !data && <ErrorBox title={`Couldn't load the ${cityName} forecast`} message={`${message} Check your connection and try again.`} onRetry={() => load(city, null)} />}
          {data && (
            <>
              {status === "error" && <div className="notice notice-warn" role="alert">Couldn't refresh the forecast. Showing the last one we loaded ({ago(data.fetchedAt)}). <button className="link" onClick={() => load(city, data)}>Try again</button></div>}
              {data.stale && status !== "error" && <div className="notice notice-warn" role="status">The live weather service isn't responding, so this forecast is from {ago(data.fetchedAt)}. Treat it with care.</div>}
              {status === "loading" && <p className="muted" role="status">Refreshing…</p>}
              <Planner forecast={data.forecast} onSave={openSheet} />
              <p className="muted small">Forecast for {cityName}, updated {ago(data.fetchedAt)}. Weather data by Open-Meteo.</p>
            </>
          )}
        </>
      )}

      {tab === "saved" && <Saved refreshKey={refresh} onCount={onCount} />}

      {open && (
        <SaveSheet
          city={city}
          cityName={cityName}
          dates={data?.forecast.daily.time ?? []}
          initial={sheet}
          onClose={() => setOpen(false)}
          onSaved={() => { setOpen(false); setRefresh((n) => n + 1); setToast("Showing saved."); setTimeout(() => setToast(""), 3000); }}
        />
      )}
    </main>
  );
}
