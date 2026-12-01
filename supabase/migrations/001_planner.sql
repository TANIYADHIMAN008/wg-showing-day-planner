-- Run in Supabase: SQL Editor -> paste -> Run.
create extension if not exists pgcrypto;

-- One row per city: the latest Open-Meteo response, so page loads never hit Open-Meteo directly.
create table if not exists public.forecast_cache (
  city_slug  text primary key,
  payload    jsonb not null,
  fetched_at timestamptz not null default now()
);

create table if not exists public.showings (
  id            uuid primary key default gen_random_uuid(),
  address       text not null check (char_length(address) between 3 and 200),
  agent_name    text not null check (char_length(agent_name) between 1 and 80),
  city_slug     text not null check (city_slug in ('brampton','mississauga','toronto','vaughan','oakville','milton')),
  slot_date     date not null,                                          -- a calendar date in Toronto
  slot_start    smallint not null check (slot_start in (10,12,14,16)), -- local hour; each slot is 2h
  booked_score  smallint check (booked_score between 0 and 100),       -- score when booked, to detect "turned bad"
  booked_summary text,
  created_at    timestamptz not null default now()
);
create index if not exists showings_date_idx on public.showings (slot_date, slot_start);

-- RLS on with no policies: the public anon key can do nothing. Only our server routes
-- (service_role key, never sent to the browser) read/write these tables.
alter table public.forecast_cache enable row level security;
alter table public.showings enable row level security;
revoke all on public.forecast_cache, public.showings from anon, authenticated;
