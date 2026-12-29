-- Server-side cache of travel times between two points (rounded to ~1 m) per mode.
-- Filled only by the travel-times edge function; not synced (clients cache their own copies).
create table public.travel_times (
  id uuid primary key default gen_random_uuid(),
  from_key text not null,
  to_key text not null,
  mode text not null check (mode in ('driving', 'walking', 'cycling')),
  seconds integer not null,
  meters integer,
  estimated boolean not null default false,
  created_at timestamptz not null default now(),
  unique (from_key, to_key, mode)
);
alter table public.travel_times enable row level security;
alter table public.travel_times force row level security;
revoke all on public.travel_times from anon, authenticated;
