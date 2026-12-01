"use client";
import { useEffect, useRef, useState } from "react";
import { slotLabel, formatDate } from "@/lib/time";
import { SLOT_STARTS } from "@/lib/recommend";

type Props = { city: string; cityName: string; dates: string[]; initial: { date: string; start: number } | null; onClose: () => void; onSaved: () => void };

export default function SaveSheet({ city, cityName, dates, initial, onClose, onSaved }: Props) {
  const [address, setAddress] = useState("");
  const [agent, setAgent] = useState(() => (typeof window !== "undefined" ? localStorage.getItem("agent_name") ?? "" : ""));
  const [date, setDate] = useState(initial?.date ?? dates[0]);
  const [start, setStart] = useState(initial?.start ?? 10);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus(), []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setErrors({}); setFailure("");
    try {
      const res = await fetch("/api/showings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address, agent_name: agent, city_slug: city, slot_date: date, slot_start: start }) });
      const body = await res.json().catch(() => ({}));
      if (res.status === 422) setErrors(body.error?.details ?? {});
      else if (!res.ok) setFailure(body.error?.message ?? "Couldn't save the showing. Check your connection and try again.");
      else { try { localStorage.setItem("agent_name", agent); } catch {} onSaved(); }
    } catch {
      setFailure("Couldn't reach the server. Check your connection and try again.");
    } finally { setSaving(false); }
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="sheet-title" noValidate>
        <h2 id="sheet-title">Save a showing in {cityName}</h2>
        <label>Property address
          <input ref={first} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="e.g. 42 Elm Street" autoComplete="street-address" aria-invalid={!!errors.address} />
          {errors.address && <span className="field-error">{errors.address}</span>}
        </label>
        <label>Agent name
          <input value={agent} onChange={(e) => setAgent(e.target.value)} autoComplete="name" aria-invalid={!!errors.agent_name} />
          {errors.agent_name && <span className="field-error">{errors.agent_name}</span>}
        </label>
        <div className="row2">
          <label>Date
            <select value={date} onChange={(e) => setDate(e.target.value)}>{dates.map((d) => <option key={d} value={d}>{formatDate(d)}</option>)}</select>
            {errors.slot_date && <span className="field-error">{errors.slot_date}</span>}
          </label>
          <label>Time
            <select value={start} onChange={(e) => setStart(Number(e.target.value))}>{SLOT_STARTS.map((h) => <option key={h} value={h}>{slotLabel(h)}</option>)}</select>
            {errors.slot_start && <span className="field-error">{errors.slot_start}</span>}
          </label>
        </div>
        {failure && <div className="notice notice-error" role="alert">{failure}</div>}
        <div className="sheet-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-gold" disabled={saving}>{saving ? "Saving…" : "Save showing"}</button>
        </div>
      </form>
    </div>
  );
}
