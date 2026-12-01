"use client";
import { useCallback, useEffect, useState } from "react";
import { CITIES } from "@/lib/cities";
import { formatDate, slotLabel } from "@/lib/time";
import type { SlotScore } from "@/lib/types";
import { ErrorBox, ScorePill, Skeleton } from "./ui";

type Showing = {
  id: string; address: string; agent_name: string; city_slug: string; slot_date: string; slot_start: number;
  booked_score: number | null; booked_summary: string | null;
  current: SlotScore | null; flagged: boolean; flag_message: string;
};

export default function Saved({ refreshKey, onCount }: { refreshKey: number; onCount: (n: number, flagged: number) => void }) {
  const [state, setState] = useState<{ status: "loading" | "ok" | "error"; items: Showing[] }>({ status: "loading", items: [] });
  const [removeError, setRemoveError] = useState("");

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: "loading" }));
    try {
      const res = await fetch("/api/showings");
      if (!res.ok) throw new Error();
      const { showings } = await res.json();
      setState({ status: "ok", items: showings });
      onCount(showings.length, showings.filter((s: Showing) => s.flagged).length);
    } catch {
      setState({ status: "error", items: [] });
    }
  }, [onCount]);
  useEffect(() => { load(); }, [load, refreshKey]);

  async function remove(id: string) {
    if (!confirm("Remove this showing?")) return;
    setRemoveError("");
    try {
      const res = await fetch(`/api/showings/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      load();
    } catch { setRemoveError("Couldn't remove the showing. Try again."); }
  }

  if (state.status === "loading") return <Skeleton rows={3} />;
  if (state.status === "error") return <ErrorBox title="Couldn't load saved showings" message="Check your connection and try again. Your showings are safe." onRetry={load} />;
  if (!state.items.length)
    return (
      <div className="notice" role="status">
        <strong>No upcoming showings saved</strong>
        <p>Pick a city on the Plan tab, choose a good slot and tap Save.</p>
      </div>
    );

  return (
    <>
      {removeError && <div className="notice notice-error" role="alert">{removeError}</div>}
      <ul className="showings">
        {state.items.map((s) => (
          <li key={s.id} className={`showing ${s.flagged ? "showing-flagged" : ""}`}>
            {s.flagged && <div className="flag" role="alert">⚠ {s.flag_message}</div>}
            <div className="slot-title">
              <strong>{s.address}</strong>
              {s.current ? <ScorePill rating={s.current.rating} score={s.current.score} /> : null}
            </div>
            <div>{formatDate(s.slot_date, { weekday: "long", month: "short", day: "numeric" })}, {slotLabel(s.slot_start)}</div>
            <div className="muted">{CITIES.find((c) => c.slug === s.city_slug)?.name} · {s.agent_name}</div>
            <p className="muted">{s.current ? `Now: ${s.current.reason}` : "Forecast unavailable right now. We'll show it again when the weather service responds."}</p>
            {s.booked_summary && s.booked_score !== null && <p className="muted small">When booked: {s.booked_summary} (score {s.booked_score})</p>}
            <button className="btn btn-ghost" onClick={() => remove(s.id)}>Remove</button>
          </li>
        ))}
      </ul>
    </>
  );
}
