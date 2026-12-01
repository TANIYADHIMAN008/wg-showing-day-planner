import type { Rating } from "@/lib/types";

export const RATING_TEXT: Record<Rating, string> = { great: "Great", good: "Good", fair: "Fair", poor: "Poor" };

export function ScorePill({ rating, score }: { rating: Rating; score: number }) {
  return (
    <span className={`pill pill-${rating}`} aria-label={`${RATING_TEXT[rating]}, score ${score} out of 100`}>
      {RATING_TEXT[rating]} <b>{score}</b>
    </span>
  );
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="skeleton" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skel-row" />)}
    </div>
  );
}

export function ErrorBox({ title, message, onRetry }: { title: string; message: string; onRetry?: () => void }) {
  return (
    <div className="notice notice-error" role="alert">
      <strong>{title}</strong>
      <p>{message}</p>
      {onRetry && <button className="btn" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 2) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}
