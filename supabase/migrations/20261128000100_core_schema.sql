-- Getaway: core schema
-- Every synced table has a client-generatable uuid `id` primary key (needed for
-- offline-first writes through PowerSync). Money is stored as integer paise.

create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Short, unambiguous invite codes (no 0/O/1/I/L).
create or replace function private.generate_invite_code(len int default 8)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  result text := '';
  i int;
begin
  for i in 1..len loop
    result := result || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------------
create table public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  display_name        text not null check (char_length(display_name) between 1 and 80),
  avatar_path         text,
  is_adult_confirmed  boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
comment on table public.profiles is 'Public profile, visible to people who share a group or trip with the user.';

-- Kept apart from profiles so UPI IDs and phone numbers are never synced to
-- devices; trip members fetch them on demand with public.get_trip_payees().
create table public.profile_private (
  id          uuid primary key references auth.users (id) on delete cascade,
  upi_vpa     text check (upi_vpa ~ '^[A-Za-z0-9._-]{2,255}@[A-Za-z][A-Za-z0-9.-]{1,63}$'),
  phone_e164  text check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Groups and trips
-- ---------------------------------------------------------------------------
create table public.groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 80),
  created_by  uuid references auth.users (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.group_members (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.groups (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role          text not null default 'member' check (role in ('owner', 'member')),
  display_name  text not null default '',  -- denormalized from profiles (trigger)
  avatar_path   text,
  joined_at     timestamptz not null default now(),
  unique (group_id, user_id)
);

create table public.trips (
  id                    uuid primary key default gen_random_uuid(),
  group_id              uuid not null references public.groups (id) on delete cascade,
  name                  text not null check (char_length(name) between 1 and 80),
  destination_name      text,
  destination_place_id  text,
  destination_lat       double precision check (destination_lat between -90 and 90),
  destination_lng       double precision check (destination_lng between -180 and 180),
  start_date            date,
  end_date              date,
  timezone              text not null default 'Asia/Kolkata',
  travel_mode           text not null default 'driving' check (travel_mode in ('driving', 'walking', 'cycling')),
  stage_override        text check (stage_override in ('planning', 'upcoming', 'active', 'completed')),
  archived_at           timestamptz,
  -- Server-managed (protected by trigger): set only by the payments webhook.
  pass_active           boolean not null default false,
  member_limit          int not null default 15 check (member_limit between 2 and 200),
  created_by            uuid references auth.users (id) on delete set null default auth.uid(),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint trip_dates_both_or_neither check ((start_date is null) = (end_date is null)),
  constraint trip_dates_order check (end_date is null or end_date >= start_date)
);

create table public.trip_members (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references public.trips (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  role          text not null default 'member' check (role in ('organizer', 'member')),
  -- Denormalized from profiles so offline devices can show names without
  -- syncing everyone's profile (kept in sync by trigger).
  display_name  text not null default '',
  avatar_path   text,
  invited_by    uuid references auth.users (id) on delete set null,
  joined_at     timestamptz not null default now(),
  unique (trip_id, user_id)
);

create table public.invites (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique default private.generate_invite_code(),
  group_id    uuid references public.groups (id) on delete cascade,
  trip_id     uuid references public.trips (id) on delete cascade,
  created_by  uuid references auth.users (id) on delete set null default auth.uid(),
  expires_at  timestamptz not null default now() + interval '30 days',
  max_uses    int check (max_uses is null or max_uses > 0),
  use_count   int not null default 0,
  revoked_at  timestamptz,
  created_at  timestamptz not null default now(),
  constraint invite_target check ((group_id is not null) or (trip_id is not null))
);

-- ---------------------------------------------------------------------------
-- Planning
-- ---------------------------------------------------------------------------
create table public.ideas (
  id                    uuid primary key default gen_random_uuid(),
  trip_id               uuid not null references public.trips (id) on delete cascade,
  kind                  text not null default 'place' check (kind in ('place', 'restaurant', 'activity', 'stay', 'link', 'note')),
  title                 text not null check (char_length(title) between 1 and 200),
  notes                 text check (char_length(notes) <= 2000),
  url                   text check (char_length(url) <= 2000),
  place_id              text,
  place_name            text,
  lat                   double precision check (lat between -90 and 90),
  lng                   double precision check (lng between -180 and 180),
  status                text not null default 'open' check (status in ('open', 'agreed', 'rejected', 'planned')),
  vote_deadline         timestamptz,
  deadline_reminded_at  timestamptz,
  created_by            uuid references auth.users (id) on delete set null default auth.uid(),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table public.votes (
  id          uuid primary key default gen_random_uuid(),
  idea_id     uuid not null references public.ideas (id) on delete cascade,
  trip_id     uuid not null references public.trips (id) on delete cascade, -- set from idea by trigger
  user_id     uuid not null references auth.users (id) on delete cascade default auth.uid(),
  value       smallint not null check (value in (-1, 1)),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (idea_id, user_id)
);

create table public.plan_items (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips (id) on delete cascade,
  day         date,                                  -- null = unscheduled
  sort_key    text collate "C" not null,             -- fractional index (byte order)
  title       text not null check (char_length(title) between 1 and 200),
  start_time  time,
  notes       text check (char_length(notes) <= 2000),
  place_id    text,
  place_name  text,
  lat         double precision check (lat between -90 and 90),
  lng         double precision check (lng between -180 and 180),
  idea_id     uuid references public.ideas (id) on delete set null,
  created_by  uuid references auth.users (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.todos (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references public.trips (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 200),
  assignee_id  uuid references auth.users (id) on delete set null,
  due_date     date,
  done_at      timestamptz,
  done_by      uuid references auth.users (id) on delete set null,
  sort_key     text collate "C" not null,
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Money (Getaway never holds or moves money; it only records it)
-- ---------------------------------------------------------------------------
create table public.expenses (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references public.trips (id) on delete cascade,
  description   text not null check (char_length(description) between 1 and 200),
  amount_paise  bigint not null check (amount_paise > 0 and amount_paise <= 100000000000),
  currency      text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  -- Nullable only so history survives account deletion ("former member");
  -- the insert policy requires a current trip member.
  paid_by       uuid references auth.users (id) on delete set null,
  split_type    text not null default 'equal' check (split_type in ('equal', 'exact', 'shares')),
  spent_on      date,
  receipt_path  text,
  created_by    uuid references auth.users (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.expense_shares (
  id            uuid primary key default gen_random_uuid(),
  expense_id    uuid not null references public.expenses (id) on delete cascade,
  trip_id       uuid not null references public.trips (id) on delete cascade, -- set from expense by trigger
  user_id       uuid references auth.users (id) on delete set null,
  amount_paise  bigint not null check (amount_paise >= 0),
  shares        int check (shares is null or shares > 0),
  unique (expense_id, user_id)
);

create table public.settlements (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references public.trips (id) on delete cascade,
  from_user     uuid references auth.users (id) on delete set null,
  to_user       uuid references auth.users (id) on delete set null,
  amount_paise  bigint not null check (amount_paise > 0),
  currency      text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  method        text not null default 'upi' check (method in ('upi', 'cash', 'other')),
  status        text not null default 'initiated' check (status in ('initiated', 'paid', 'confirmed', 'cancelled')),
  note          text check (char_length(note) <= 200),
  paid_at       timestamptz,
  confirmed_at  timestamptz,
  created_by    uuid references auth.users (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint settlement_parties check (from_user <> to_user)
);

-- ---------------------------------------------------------------------------
-- Trip safety: live location and SOS
-- ---------------------------------------------------------------------------
create table public.location_shares (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade default auth.uid(),
  started_at  timestamptz not null default now(),
  ends_at     timestamptz not null,
  stopped_at  timestamptz,
  created_at  timestamptz not null default now(),
  constraint share_window check (ends_at > started_at)
);

-- Only the latest position per person per trip. No location history.
create table public.last_locations (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references public.trips (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade default auth.uid(),
  lat          double precision not null check (lat between -90 and 90),
  lng          double precision not null check (lng between -180 and 180),
  accuracy_m   real check (accuracy_m >= 0),
  battery_pct  smallint check (battery_pct between 0 and 100),
  is_moving    boolean,
  recorded_at  timestamptz not null,
  updated_at   timestamptz not null default now(),
  unique (trip_id, user_id)
);

create table public.sos_alerts (
  id                 uuid primary key default gen_random_uuid(),
  trip_id            uuid not null references public.trips (id) on delete cascade,
  user_id            uuid not null references auth.users (id) on delete cascade default auth.uid(),
  lat                double precision check (lat between -90 and 90),
  lng                double precision check (lng between -180 and 180),
  accuracy_m         real,
  battery_pct        smallint check (battery_pct between 0 and 100),
  message            text check (char_length(message) <= 280),
  is_test            boolean not null default false,
  client_created_at  timestamptz,                    -- when the button was pressed (may be offline)
  created_at         timestamptz not null default now(), -- when the server received it
  resolved_at        timestamptz,
  resolved_by        uuid references auth.users (id) on delete set null
);

-- Honest delivery tracking: pushed_at = handed to the push service;
-- delivered_at = the recipient's device acknowledged; seen_at = opened.
create table public.sos_receipts (
  id             uuid primary key default gen_random_uuid(),
  alert_id       uuid not null references public.sos_alerts (id) on delete cascade,
  trip_id        uuid not null references public.trips (id) on delete cascade,
  user_id        uuid not null references auth.users (id) on delete cascade,
  pushed_at      timestamptz,
  push_error     text,
  delivered_at   timestamptz,
  seen_at        timestamptz,
  responding_at  timestamptz,
  unique (alert_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Memories
-- ---------------------------------------------------------------------------
create table public.memories (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade default auth.uid(),
  photo_path  text not null,  -- storage path in bucket "memories": {trip_id}/{user_id}/{file}
  caption     text check (char_length(caption) <= 500),
  day         date,
  place_name  text,
  lat         double precision check (lat between -90 and 90),
  lng         double precision check (lng between -180 and 180),
  width       int,
  height      int,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Routing cache (shared, written only by edge functions)
-- ---------------------------------------------------------------------------
create table public.travel_times (
  id          uuid primary key default gen_random_uuid(),
  cache_key   text not null unique,  -- "{mode}:{lat5},{lng5}>{lat5},{lng5}"
  mode        text not null check (mode in ('driving', 'walking', 'cycling')),
  duration_s  int not null check (duration_s >= 0),
  distance_m  int not null check (distance_m >= 0),
  fetched_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Payments and entitlements (written only by the RevenueCat/Razorpay webhooks)
-- ---------------------------------------------------------------------------
create table public.purchases (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid references auth.users (id) on delete set null,
  trip_id               uuid references public.trips (id) on delete set null,
  product               text not null check (product in ('trip_pass', 'plus_monthly', 'plus_yearly')),
  store                 text not null check (store in ('app_store', 'play_store', 'razorpay', 'promo', 'other')),
  store_transaction_id  text,
  event_id              text not null unique,  -- idempotency key from the webhook
  status                text not null check (status in ('active', 'refunded', 'expired', 'cancelled')),
  expires_at            timestamptz,
  raw                   jsonb not null default '{}'::jsonb,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table public.user_entitlements (
  user_id          uuid primary key references auth.users (id) on delete cascade,
  plus_active      boolean not null default false,
  plus_expires_at  timestamptz,
  updated_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Notifications, consent, preferences
-- ---------------------------------------------------------------------------
create table public.push_tokens (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade default auth.uid(),
  token       text not null unique,
  platform    text not null check (platform in ('ios', 'android', 'web')),
  updated_at  timestamptz not null default now()
);

create table public.notification_prefs (
  user_id     uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  -- e.g. {"expense_added": false}; missing key = enabled. SOS can be disabled
  -- only by the client after a warning.
  prefs       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- Append-only DPDP consent log.
create table public.consents (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade default auth.uid(),
  purpose         text not null check (purpose in ('terms', 'location_sharing', 'photos', 'notifications', 'analytics', 'marketing')),
  granted         boolean not null,
  notice_version  text not null,
  created_at      timestamptz not null default now()
);

-- Server-side queue of push notifications (service role only).
create table public.notification_outbox (
  id             uuid primary key default gen_random_uuid(),
  type           text not null,
  trip_id        uuid references public.trips (id) on delete cascade,
  recipient_ids  uuid[] not null,
  title          text not null,
  body           text not null,
  data           jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  sent_at        timestamptz,
  attempts       int not null default 0,
  last_error     text
);

-- ---------------------------------------------------------------------------
-- Indexes (every foreign key + common lookups)
-- ---------------------------------------------------------------------------
create index on public.group_members (user_id);
create index on public.trips (group_id);
create index on public.trip_members (user_id);
create index on public.invites (trip_id);
create index on public.invites (group_id);
create index on public.ideas (trip_id);
create index on public.votes (trip_id);
create index on public.plan_items (trip_id, day, sort_key);
create index on public.plan_items (idea_id);
create index on public.todos (trip_id, sort_key);
create index on public.todos (assignee_id);
create index on public.expenses (trip_id);
create index on public.expenses (paid_by);
create index on public.expense_shares (trip_id);
create index on public.expense_shares (user_id);
create index on public.settlements (trip_id);
create index on public.location_shares (trip_id, user_id);
create index on public.sos_alerts (trip_id, created_at desc);
create index on public.sos_receipts (trip_id);
create index on public.memories (trip_id, day);
create index on public.purchases (trip_id);
create index on public.purchases (user_id);
create index on public.push_tokens (user_id);
create index on public.consents (user_id, purpose, created_at desc);
create index on public.notification_outbox (created_at) where sent_at is null;

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'profile_private', 'groups', 'trips', 'ideas', 'votes', 'plan_items',
    'todos', 'expenses', 'settlements', 'last_locations', 'memories', 'purchases',
    'user_entitlements', 'push_tokens', 'notification_prefs'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
  end loop;
end;
$$;
