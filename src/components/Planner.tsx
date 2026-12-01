"use client";
import { useMemo, useState } from "react";
import { rankSlots, scoreSlot, SLOT_STARTS } from "@/lib/recommend";
import { clockLabel, formatDate, slotLabel, torontoNow } from "@/lib/time";
import type { Forecast, SlotScore } from "@/lib/types";
import { describeCode } from "@/lib/weather";
import { ScorePill } from "./ui";

const max = (a: (number | null)[]) => Math.max(0, ...a.filter((x): x is number => x !== null));

function dayStats(f: Forecast, date: string) {
  const idx = f.hourly.time.map((t, i) => (t.startsWith(date) && +t.slice(11, 13) >= 10 && +t.slice(11, 13) < 18 ? i : -1)).filter((i) => i >= 0);
  const di = f.daily.time.indexOf(date);
  return {
    rain: max(idx.map((i) => f.hourly.precipitation_probability[i])),
    gust: max(idx.map((i) => f.hourly.wind_gusts_10m[i])),
    hi: f.daily.temperature_2m_max[di],
    lo: f.daily.temperature_2m_min[di],
    code: f.daily.weather_code[di],
    sunset: f.daily.sunset[di],
  };
}

export default function Planner({ forecast, onSave }: { forecast: Forecast; onSave: (s: SlotScore) => void }) {
  const [showAll, setShowAll] = useState(false);
  const ranked = useMemo(() => rankSlots(forecast), [forecast]);
  const today = torontoNow().date;
  const best = ranked[0];
  const list = showAll ? ranked : ranked.slice(0, 5);

  return (
    <>
      {best ? (
        <section className="hero" aria-labelledby="best">
          <p id="best" className="hero-kicker">Best time for a showing</p>
          <h2>{formatDate(best.date, { weekday: "long", month: "short", day: "numeric" })}, {best.label}</h2>
          <p className="hero-reason">{best.reason}</p>
          <div className="hero-row">
            <ScorePill rating={best.rating} score={best.score} />
            <button className="btn btn-gold" onClick={() => onSave(best)}>Save a showing here</button>
          </div>
        </section>
      ) : (
        <div className="notice" role="status">
          <strong>No showing slots left this week</strong>
          <p>Today's showing hours (10 AM–6 PM) are over and there's no forecast for later days yet. Check back tomorrow morning.</p>
        </div>
      )}

      <section aria-labelledby="week">
        <h2 id="week" className="h2">Week ahead</h2>
        <ul className="week">
          {forecast.daily.time.map((date) => {
            const s = dayStats(forecast, date);
            const w = describeCode(s.code);
            return (
              <li key={date} className="day">
                <div className="day-top">
                  <span className="day-icon" aria-hidden>{w.icon}</span>
                  <div>
                    <strong>{date === today ? "Today" : formatDate(date, { weekday: "short", month: "short", day: "numeric" })}</strong>
                    <div className="muted">{w.text}</div>
                  </div>
                  <div className="day-temp">{s.hi !== null ? Math.round(s.hi) : "–"}° <span className="muted">/ {s.lo !== null ? Math.round(s.lo) : "–"}°</span></div>
                </div>
                <div className="segs" role="img" aria-label="Rating for each showing slot that day">
                  {SLOT_STARTS.map((h) => {
                    const sc = scoreSlot(forecast, date, h);
                    return <span key={h} className={`seg ${sc ? `seg-${sc.rating}` : "seg-none"}`} title={sc ? `${slotLabel(h)}: ${sc.rating} (${sc.score})` : "No data"}>{sc ? sc.score : "–"}</span>;
                  })}
                </div>
                <div className="muted day-meta">Rain up to {Math.round(s.rain)}% · gusts {Math.round(s.gust)} km/h · sunset {s.sunset ? clockLabel(s.sunset) : "–"}</div>
              </li>
            );
          })}
        </ul>
        <p className="muted legend">Bars show 10–12, 12–2, 2–4 and 4–6 PM, left to right. Higher is better.</p>
      </section>

      {ranked.length > 0 && (
        <section aria-labelledby="rank">
          <h2 id="rank" className="h2">All slots, best first</h2>
          <ol className="ranked">
            {list.map((s, i) => (
              <li key={`${s.date}${s.start}`} className={`slot slot-${s.rating}`}>
                <span className="rank-n">{i + 1}</span>
                <div className="slot-body">
                  <div className="slot-title">
                    <strong>{s.date === today ? "Today" : formatDate(s.date)}, {s.label}</strong>
                    <ScorePill rating={s.rating} score={s.score} />
                  </div>
                  <p className="muted">{s.reason}</p>
                </div>
                <button className="btn btn-ghost" onClick={() => onSave(s)} aria-label={`Save showing ${formatDate(s.date)} ${s.label}`}>Save</button>
              </li>
            ))}
          </ol>
          {ranked.length > 5 && (
            <button className="btn btn-wide" onClick={() => setShowAll((v) => !v)}>{showAll ? "Show top 5 only" : `Show all ${ranked.length} slots`}</button>
          )}
        </section>
      )}
    </>
  );
}
