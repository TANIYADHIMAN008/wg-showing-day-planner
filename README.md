# Showing Day Planner (Task 2)

Pick a GTA city, see the week ahead, get a ranked list of the best showing slots, and save planned showings.
Next.js (App Router, TypeScript) on Vercel, Supabase (cache + saved showings), Open-Meteo (no key).

## Run locally
```bash
npm install
cp .env.example .env.local      # SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
# Supabase dashboard -> SQL Editor -> run supabase/migrations/001_planner.sql
npm run dev                     # http://localhost:3000
npm test                        # 25 tests: scoring, ranking, Toronto time, cache behaviour, validation
```

## How a slot is scored (0-100)
Slots are 10-12, 12-2, 2-4 and 4-6 PM. Each starts at 100, then loses points for what actually hurts a showing:

| Factor | Max penalty | Why |
|---|---|---|
| Rain/snow chance | -50 | Visitors cancel; wet shoes on floors |
| Rain/snow amount | -30 | Steady rain is worse than a 40% sprinkle chance |
| Thunderstorm / freezing rain / snow / fog | -55 / -35 / -25 / -15 | Unsafe or unpleasant regardless of probability |
| Feels-like outside 15-24°C | -30 | People rush through uncomfortable showings; heat costs 2x per degree vs cold |
| Wind gusts over 30 km/h | -20 | Doors, signs, standing outside |
| After sunset | -30 | In winter 4-6 PM is already dark: bad exterior photos, feels unsafe |
| Heavy overcast | -4 | Flat light in photos |

80+ great, 60-79 good, 40-59 fair, below 40 poor. Each slot gets a plain-English reason ("Dry, 12°C, light wind", "60% chance of rain (1.2 mm), 8°C, breezy, sun sets at 4:46 PM"). Ties go to the earlier slot. Slots that already ended are not recommended.
A saved showing is **flagged** when the forecast drops into "poor", or loses 20+ points since booking (the score at booking time is stored).

## Caching and API usage
`Browser -> /api/forecast -> Supabase forecast_cache -> (only if older than 60 min) Open-Meteo`.
- One row per city. Fresh cache (<60 min) is served with no Open-Meteo call. Open-Meteo's models update about hourly, so refreshing more often gains nothing.
- Worst case: 6 cities x 24 refreshes/day = 144 calls/day, far under the free limit, no matter how many people use the app.
- If Open-Meteo is down, the stale cached copy is served and the UI says how old it is. If there is no cache at all, the user sees a clear error with a Try again button.
- One city failing never hides the others on the Saved tab. A failed cache write never breaks the response.

## Times
Open-Meteo is asked for `timezone=America/Toronto`, so every timestamp is Toronto wall-clock time. "Today" and "slot already over" are computed in Toronto time (not the browser's or Vercel's UTC). Dates are formatted anchored to UTC so a phone in another timezone can't shift the day.

## Failure, loading, empty states
Skeleton while loading; error card with retry if nothing can be loaded; yellow banner if showing old data; friendly message when no slots are left today; empty state on Saved; inline field errors in the form. The app keeps the last good forecast on screen if a refresh fails.

## Security
RLS is enabled on both tables with no policies, so the public anon key can do nothing. Only the server routes use the service-role key (env var, never `NEXT_PUBLIC_`, never sent to the browser).

## Assumptions / skipped
No login (per brief), so anyone with the URL can add or remove showings; with more time: auth, rate limiting, per-agent views, editing a showing, notifications when a flag appears, using each hour's real daylight, a proper scheduled refresh (Vercel cron) instead of refresh-on-request, and component/E2E tests. Showings can only be booked within the 7-day forecast window. The scoring weights are my judgement, not calibrated against real turnout data.

## How I used AI
>## How I used AI

I used ChatGPT as a development assistant to help understand requirements, review implementation decisions, troubleshoot errors, improve test coverage, and refine the README.

One mistake I caught was when AI initially transcribed my Supabase project URL incorrectly from a screenshot, introducing a space into the URL. This caused the Supabase client to report an invalid URL. I checked the actual Project URL in the Supabase dashboard, corrected my `.env.local` file, restarted the development server, and verified that saving and retrieving showings worked correctly.

I reviewed and tested the implementation rather than relying blindly on AI-generated suggestions..
