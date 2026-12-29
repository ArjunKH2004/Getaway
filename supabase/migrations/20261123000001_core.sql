-- Getaway core schema.
-- Every table has a client-generated uuid `id` primary key (PowerSync requires a single `id` column).
-- Natural keys (e.g. one vote per member per idea) are enforced with unique constraints.
-- Row-level security is ON for every table. Membership checks go through security-definer helpers.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  avatar_url text,
  is_adult_confirmed boolean not null default false,
  plus_active boolean not null default false,          -- written only by the RevenueCat webhook
  plus_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is 'Public-to-co-members profile. UPI ID and phone live in profile_contacts (trip members only).';

-- Split out so UPI ID / phone are visible only to people who share a TRIP (spec 9.6, 12).
create table public.profile_contacts (
  id uuid primary key references auth.users (id) on delete cascade,
  upi_vpa text check (upi_vpa is null or upi_vpa ~ '^[A-Za-z0-9._-]{2,200}@[A-Za-z][A-Za-z0-9.-]{1,63}$'),
  phone text check (phone is null or phone ~ '^\+?[0-9 ]{7,20}$'),
  updated_at timestamptz not null default now()
);

create table public.user_settings (
  id uuid primary key references auth.users (id) on delete cascade,
  notification_prefs jsonb not null default '{}'::jsonb,
  wifi_only_uploads boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('organizer', 'member')),
  joined_at timestamptz not null default now(),
  unique (group_id, user_id)
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  destination_place_id text,
  destination_name text not null default '',
  destination_lat double precision,
  destination_lng double precision,
  cover_photo_url text,
  start_date date,
  end_date date,
  dates_fixed boolean not null default false,
  stage_override text check (stage_override in ('planning', 'upcoming', 'active', 'completed')),
  timezone text not null default 'Asia/Kolkata',
  travel_mode text not null default 'driving' check (travel_mode in ('driving', 'walking', 'cycling')),
  pass_active boolean not null default false,          -- written only by payment webhooks
  archived_at timestamptz,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not dates_fixed or (start_date is not null and end_date is not null and end_date >= start_date))
);

create table public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('organizer', 'member')),
  joined_at timestamptz not null default now(),
  invited_by uuid references auth.users (id) on delete set null,
  unique (trip_id, user_id)
);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Za-z0-9]{6,16}$'),
  group_id uuid references public.groups (id) on delete cascade,
  trip_id uuid references public.trips (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz,
  max_uses integer check (max_uses is null or max_uses > 0),
  uses integer not null default 0,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check ((group_id is not null) <> (trip_id is not null))
);

create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  type text not null default 'text' check (type in ('place', 'restaurant', 'activity', 'link', 'text')),
  title text not null check (char_length(title) between 1 and 200),
  place_id text,
  place_name text,
  lat double precision,
  lng double precision,
  url text,
  notes text,
  status text not null default 'open' check (status in ('open', 'agreed', 'rejected', 'planned')),
  approved_by uuid references auth.users (id) on delete set null,
  vote_deadline timestamptz,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.votes (
  id uuid primary key,                                  -- deterministic uuidv5(idea_id:user_id) from the client
  idea_id uuid not null references public.ideas (id) on delete cascade,
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  value smallint not null check (value in (-1, 1)),
  updated_at timestamptz not null default now(),
  unique (idea_id, user_id)
);

create table public.plan_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  day date,                                              -- null = Unscheduled
  sort_key text not null collate "C",
  title text not null check (char_length(title) between 1 and 200),
  time text check (time is null or time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  place_id text,
  place_name text,
  lat double precision,
  lng double precision,
  notes text,
  idea_id uuid references public.ideas (id) on delete set null,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.todos (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  assignee_id uuid references auth.users (id) on delete set null,
  due_date date,
  done boolean not null default false,
  done_by uuid references auth.users (id) on delete set null,
  sort_key text not null collate "C",
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 200),
  amount_paise bigint not null check (amount_paise > 0 and amount_paise < 100000000000),
  currency text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  paid_by uuid not null references auth.users (id) on delete cascade,
  split_type text not null check (split_type in ('equal', 'exact', 'shares')),
  spent_on date not null default current_date,
  receipt_path text,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.expense_shares (
  id uuid primary key,                                  -- deterministic uuidv5(expense_id:user_id)
  expense_id uuid not null references public.expenses (id) on delete cascade,
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  amount_paise bigint not null check (amount_paise >= 0),
  shares integer check (shares is null or shares > 0),
  unique (expense_id, user_id)
);

create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  amount_paise bigint not null check (amount_paise > 0),
  currency text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'initiated' check (status in ('initiated', 'paid', 'confirmed', 'cancelled')),
  method text not null default 'upi' check (method in ('upi', 'cash', 'other')),
  created_by uuid not null references auth.users (id) on delete cascade,
  paid_at timestamptz,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_user <> to_user)
);

create table public.location_shares (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  stopped_at timestamptz,
  check (ends_at > started_at)
);

create table public.last_locations (
  id uuid primary key,                                  -- deterministic uuidv5(trip_id:user_id)
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  accuracy real,
  battery real check (battery is null or battery between 0 and 1),
  moving boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (trip_id, user_id)
);

create table public.sos_alerts (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  lat double precision,
  lng double precision,
  accuracy real,
  battery real,
  message text check (message is null or char_length(message) <= 280),
  is_test boolean not null default false,
  client_created_at timestamptz not null,
  created_at timestamptz not null default now(),       -- server receipt time: "Sending" ends here
  dispatched_at timestamptz,                            -- set by sos-dispatch after pushes are accepted
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null
);

create table public.sos_receipts (
  id uuid primary key,                                  -- deterministic uuidv5(alert_id:user_id)
  alert_id uuid not null references public.sos_alerts (id) on delete cascade,
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  delivered_at timestamptz,
  seen_at timestamptz,
  responding_at timestamptz,
  unique (alert_id, user_id)
);

create table public.memories (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  photo_path text,
  caption text check (caption is null or char_length(caption) <= 500),
  day date,
  place_name text,
  keep_location boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.trips (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  product text not null,
  store text not null check (store in ('app_store', 'play_store', 'razorpay', 'promotional', 'other')),
  revenuecat_event_id text unique,
  external_id text,
  status text not null check (status in ('active', 'refunded', 'revoked', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.push_tokens (
  id uuid primary key,                                  -- deterministic uuidv5(token)
  user_id uuid not null references auth.users (id) on delete cascade,
  token text not null unique,
  platform text not null check (platform in ('ios', 'android', 'web')),
  updated_at timestamptz not null default now()
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  purpose text not null check (purpose in ('terms', 'location', 'photos', 'notifications', 'analytics', 'marketing')),
  notice_version text not null,
  granted_at timestamptz not null default now(),
  withdrawn_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Indexes on every foreign key (+ a few lookups)
-- ---------------------------------------------------------------------------
create index on public.groups (created_by);
create index on public.group_members (user_id);
create index on public.trips (group_id);
create index on public.trips (created_by);
create index on public.trip_members (user_id);
create index on public.trip_members (invited_by);
create index on public.invites (group_id);
create index on public.invites (trip_id);
create index on public.invites (created_by);
create index on public.ideas (trip_id);
create index on public.ideas (created_by);
create index on public.ideas (approved_by);
create index on public.votes (trip_id);
create index on public.votes (user_id);
create index on public.plan_items (trip_id, day, sort_key);
create index on public.plan_items (idea_id);
create index on public.plan_items (created_by);
create index on public.todos (trip_id, sort_key);
create index on public.todos (assignee_id);
create index on public.todos (done_by);
create index on public.todos (created_by);
create index on public.expenses (trip_id);
create index on public.expenses (paid_by);
create index on public.expenses (created_by);
create index on public.expense_shares (trip_id);
create index on public.expense_shares (user_id);
create index on public.settlements (trip_id);
create index on public.settlements (from_user);
create index on public.settlements (to_user);
create index on public.settlements (created_by);
create index on public.location_shares (trip_id);
create index on public.location_shares (user_id);
create index on public.last_locations (user_id);
create index on public.sos_alerts (trip_id);
create index on public.sos_alerts (user_id);
create index on public.sos_alerts (resolved_by);
create index on public.sos_receipts (trip_id);
create index on public.sos_receipts (user_id);
create index on public.memories (trip_id);
create index on public.memories (user_id);
create index on public.purchases (trip_id);
create index on public.purchases (user_id);
create index on public.push_tokens (user_id);
create index on public.consents (user_id, purpose);

-- ---------------------------------------------------------------------------
-- Helper functions (security definer, stable, empty search_path)
-- ---------------------------------------------------------------------------
create or replace function public.is_group_member(p_group_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_group_organizer(p_group_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = (select auth.uid()) and gm.role = 'organizer'
  );
$$;

create or replace function public.is_trip_member(p_trip_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trip_members tm
    where tm.trip_id = p_trip_id and tm.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_trip_organizer(p_trip_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trip_members tm
    where tm.trip_id = p_trip_id and tm.user_id = (select auth.uid()) and tm.role = 'organizer'
  );
$$;

-- A group is visible to its members and to guests on one of its trips.
create or replace function public.can_see_group(p_group_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_group_member(p_group_id) or exists (
    select 1 from public.trip_members tm join public.trips t on t.id = tm.trip_id
    where t.group_id = p_group_id and tm.user_id = (select auth.uid())
  );
$$;

create or replace function public.trip_group_id(p_trip_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select t.group_id from public.trips t where t.id = p_trip_id;
$$;

-- True when the caller and p_user share at least one trip.
create or replace function public.shares_trip_with(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user = (select auth.uid()) or exists (
    select 1 from public.trip_members a join public.trip_members b on a.trip_id = b.trip_id
    where a.user_id = (select auth.uid()) and b.user_id = p_user
  );
$$;

-- True when the caller and p_user share a group or a trip.
create or replace function public.shares_group_or_trip_with(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.shares_trip_with(p_user) or exists (
    select 1 from public.group_members a join public.group_members b on a.group_id = b.group_id
    where a.user_id = (select auth.uid()) and b.user_id = p_user
  );
$$;

-- Whether the server is acting: edge functions using the service-role key, or direct database
-- sessions (migrations, seed, pg_cron) which carry no JWT claims. API requests through PostgREST
-- always carry claims (even anon), so clients can never satisfy this.
create or replace function public.is_service()
returns boolean language sql stable set search_path = '' as $$
  select coalesce((select auth.role()), '') = 'service_role'
      or nullif(current_setting('request.jwt.claims', true), '') is null;
$$;

-- Trip stage computed from dates (mirrors src/features/trips/stage.ts).
create or replace function public.trip_stage(p_trip public.trips, p_today date default (now() at time zone 'Asia/Kolkata')::date)
returns text language sql stable set search_path = '' as $$
  select case
    when p_trip.stage_override is not null then p_trip.stage_override
    when not p_trip.dates_fixed or p_trip.start_date is null then 'planning'
    when p_today < p_trip.start_date then 'upcoming'
    when p_today <= p_trip.end_date then 'active'
    else 'completed'
  end;
$$;

create or replace function public.is_trip_active(p_trip_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select public.trip_stage(t) = 'active' from public.trips t where t.id = p_trip_id), false);
$$;

-- ---------------------------------------------------------------------------
-- Triggers: updated_at, protected columns, column-level edit rules
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['profiles','profile_contacts','user_settings','groups','trips','ideas','votes',
                           'plan_items','todos','expenses','settlements','purchases','push_tokens'] loop
    execute format('create trigger touch_updated_at before update on public.%I
                    for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- Entitlement columns are written only by the server.
create or replace function public.protect_entitlements()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_service() then return new; end if;
  if tg_table_name = 'trips' then
    if tg_op = 'INSERT' then new.pass_active := false;
    else new.pass_active := old.pass_active; end if;
  elsif tg_table_name = 'profiles' then
    if tg_op = 'INSERT' then new.plus_active := false; new.plus_expires_at := null;
    else new.plus_active := old.plus_active; new.plus_expires_at := old.plus_expires_at; end if;
  end if;
  return new;
end;
$$;
create trigger protect_entitlements before insert or update on public.trips
  for each row execute function public.protect_entitlements();
create trigger protect_entitlements before insert or update on public.profiles
  for each row execute function public.protect_entitlements();

-- Members may reorder / move anyone's plan items, but only the author or an organizer may change content.
create or replace function public.guard_plan_item_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_service() or old.created_by = (select auth.uid()) or public.is_trip_organizer(old.trip_id) then
    return new;
  end if;
  if (new.title, new.time, new.place_id, new.place_name, new.lat, new.lng, new.notes, new.idea_id, new.trip_id, new.created_by)
     is distinct from
     (old.title, old.time, old.place_id, old.place_name, old.lat, old.lng, old.notes, old.idea_id, old.trip_id, old.created_by) then
    raise exception 'Only the author or an organizer can edit this activity' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger guard_plan_item_update before update on public.plan_items
  for each row execute function public.guard_plan_item_update();

-- Members may tick / reorder any to-do; content edits are author / organizer / assignee only.
create or replace function public.guard_todo_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_service() or old.created_by = (select auth.uid()) or public.is_trip_organizer(old.trip_id) then
    return new;
  end if;
  if (new.title, new.assignee_id, new.due_date, new.trip_id, new.created_by)
     is distinct from (old.title, old.assignee_id, old.due_date, old.trip_id, old.created_by) then
    raise exception 'Only the author or an organizer can edit this to-do' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger guard_todo_update before update on public.todos
  for each row execute function public.guard_todo_update();

-- Ideas: only the organizer may approve / reject.
create or replace function public.guard_idea_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_service() or public.is_trip_organizer(old.trip_id) then return new; end if;
  if (new.status, new.approved_by, new.trip_id, new.created_by)
     is distinct from (old.status, old.approved_by, old.trip_id, old.created_by) then
    raise exception 'Only an organizer can approve or reject ideas' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger guard_idea_update before update on public.ideas
  for each row execute function public.guard_idea_update();

-- Settlement state machine: payer marks paid / cancels; receiver confirms; either can record cash.
create or replace function public.guard_settlement()
returns trigger language plpgsql set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if public.is_service() then return new; end if;
  if tg_op = 'UPDATE' then
    if (new.trip_id, new.from_user, new.to_user, new.amount_paise, new.currency, new.created_by)
       is distinct from (old.trip_id, old.from_user, old.to_user, old.amount_paise, old.currency, old.created_by) then
      raise exception 'Settlement amount and people cannot change' using errcode = '42501';
    end if;
    if new.status = 'confirmed' and old.status <> 'confirmed' and uid <> new.to_user then
      raise exception 'Only the receiver can confirm a payment' using errcode = '42501';
    end if;
    if old.status = 'confirmed' and new.status <> 'confirmed' and uid <> new.to_user then
      raise exception 'Only the receiver can reopen a confirmed payment' using errcode = '42501';
    end if;
  else
    if new.status = 'confirmed' and uid <> new.to_user then
      raise exception 'Only the receiver can confirm a payment' using errcode = '42501';
    end if;
  end if;
  if new.status = 'paid' and new.paid_at is null then new.paid_at := now(); end if;
  if new.status = 'confirmed' and new.confirmed_at is null then new.confirmed_at := now(); end if;
  return new;
end;
$$;
create trigger guard_settlement before insert or update on public.settlements
  for each row execute function public.guard_settlement();

-- SOS: server sets created_at; clients can only resolve.
create or replace function public.guard_sos_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_service() then return new; end if;
  if (new.trip_id, new.user_id, new.lat, new.lng, new.battery, new.message, new.is_test,
      new.client_created_at, new.created_at, new.dispatched_at)
     is distinct from
     (old.trip_id, old.user_id, old.lat, old.lng, old.battery, old.message, old.is_test,
      old.client_created_at, old.created_at, old.dispatched_at) then
    raise exception 'An SOS alert can only be resolved' using errcode = '42501';
  end if;
  if new.resolved_at is not null and new.resolved_by is null then new.resolved_by := (select auth.uid()); end if;
  return new;
end;
$$;
create trigger guard_sos_update before update on public.sos_alerts
  for each row execute function public.guard_sos_update();

create or replace function public.guard_sos_receipt_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_service() then return new; end if;
  if (new.alert_id, new.trip_id, new.user_id, new.delivered_at)
     is distinct from (old.alert_id, old.trip_id, old.user_id, old.delivered_at) then
    raise exception 'Only seen / responding can be set' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger guard_sos_receipt_update before update on public.sos_receipts
  for each row execute function public.guard_sos_receipt_update();

-- Denormalised trip_id must match the parent row.
create or replace function public.check_child_trip()
returns trigger language plpgsql set search_path = '' as $$
declare parent_trip uuid;
begin
  if tg_table_name = 'votes' then
    select trip_id into parent_trip from public.ideas where id = new.idea_id;
  elsif tg_table_name = 'expense_shares' then
    select trip_id into parent_trip from public.expenses where id = new.expense_id;
  elsif tg_table_name = 'sos_receipts' then
    select trip_id into parent_trip from public.sos_alerts where id = new.alert_id;
  end if;
  if parent_trip is distinct from new.trip_id then
    raise exception 'trip_id does not match parent' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger check_child_trip before insert or update on public.votes
  for each row execute function public.check_child_trip();
create trigger check_child_trip before insert or update on public.expense_shares
  for each row execute function public.check_child_trip();
create trigger check_child_trip before insert or update on public.sos_receipts
  for each row execute function public.check_child_trip();

-- Location rows may only be written while the trip is active and a share is running.
create or replace function public.guard_last_location()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_service() then return new; end if;
  if not public.is_trip_active(new.trip_id) then
    raise exception 'Location sharing is only available during an active trip' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.location_shares s
    where s.trip_id = new.trip_id and s.user_id = new.user_id
      and s.stopped_at is null and s.ends_at > now() - interval '5 minutes'
  ) then
    raise exception 'No active location share' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger guard_last_location before insert or update on public.last_locations
  for each row execute function public.guard_last_location();

-- New auth user -> profile, contacts, settings rows.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, is_adult_confirmed)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), nullif(new.raw_user_meta_data ->> 'full_name', ''),
             nullif(new.raw_user_meta_data ->> 'name', ''), split_part(coalesce(new.email, ''), '@', 1)),
    coalesce((new.raw_user_meta_data ->> 'is_adult_confirmed')::boolean, false)
  );
  insert into public.profile_contacts (id) values (new.id);
  insert into public.user_settings (id) values (new.id);
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','profile_contacts','user_settings','groups','group_members','trips',
    'trip_members','invites','ideas','votes','plan_items','todos','expenses','expense_shares','settlements',
    'location_shares','last_locations','sos_alerts','sos_receipts','memories','purchases','push_tokens','consents'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (public.shares_group_or_trip_with(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- profile_contacts (UPI ID, phone): trip co-members only
create policy contacts_select on public.profile_contacts for select to authenticated
  using (public.shares_trip_with(id));
create policy contacts_insert on public.profile_contacts for insert to authenticated
  with check (id = (select auth.uid()));
create policy contacts_update on public.profile_contacts for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- user_settings: self only
create policy settings_all on public.user_settings for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- groups
create policy groups_select on public.groups for select to authenticated
  using (public.can_see_group(id) or created_by = (select auth.uid()));
create policy groups_insert on public.groups for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy groups_update on public.groups for update to authenticated
  using (public.is_group_organizer(id)) with check (public.is_group_organizer(id));
create policy groups_delete on public.groups for delete to authenticated
  using (public.is_group_organizer(id));

-- group_members
create policy gm_select on public.group_members for select to authenticated
  using (public.can_see_group(group_id));
create policy gm_insert on public.group_members for insert to authenticated
  with check (
    -- the creator bootstraps themselves as organizer
    (user_id = (select auth.uid()) and role = 'organizer'
      and exists (select 1 from public.groups g where g.id = group_id and g.created_by = (select auth.uid()))
      and not exists (select 1 from public.group_members x where x.group_id = group_members.group_id))
    -- organizers can add people (joining by link goes through accept_invite())
    or public.is_group_organizer(group_id)
  );
create policy gm_update on public.group_members for update to authenticated
  using (public.is_group_organizer(group_id)) with check (public.is_group_organizer(group_id));
create policy gm_delete on public.group_members for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_group_organizer(group_id));

-- trips
create policy trips_select on public.trips for select to authenticated
  using (public.is_trip_member(id) or public.is_group_member(group_id) or created_by = (select auth.uid()));
create policy trips_insert on public.trips for insert to authenticated
  with check (created_by = (select auth.uid()) and public.is_group_member(group_id));
create policy trips_update on public.trips for update to authenticated
  using (public.is_trip_organizer(id)) with check (public.is_trip_organizer(id));
create policy trips_delete on public.trips for delete to authenticated
  using (public.is_trip_organizer(id));

-- trip_members
create policy tm_select on public.trip_members for select to authenticated
  using (public.is_trip_member(trip_id) or public.is_group_member(public.trip_group_id(trip_id)));
create policy tm_insert on public.trip_members for insert to authenticated
  with check (
    (user_id = (select auth.uid()) and role = 'organizer'
      and exists (select 1 from public.trips t where t.id = trip_id and t.created_by = (select auth.uid()))
      and not exists (select 1 from public.trip_members x where x.trip_id = trip_members.trip_id))
    -- a group member can join their own group's trip
    or (user_id = (select auth.uid()) and role = 'member' and public.is_group_member(public.trip_group_id(trip_id)))
    -- the organizer can add members of the group
    or (public.is_trip_organizer(trip_id)
        and exists (select 1 from public.group_members gm
                    where gm.group_id = public.trip_group_id(trip_id) and gm.user_id = trip_members.user_id))
  );
create policy tm_update on public.trip_members for update to authenticated
  using (public.is_trip_organizer(trip_id)) with check (public.is_trip_organizer(trip_id));
create policy tm_delete on public.trip_members for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_trip_organizer(trip_id));

-- invites
create policy invites_select on public.invites for select to authenticated
  using (created_by = (select auth.uid())
         or (trip_id is not null and public.is_trip_member(trip_id))
         or (group_id is not null and public.is_group_member(group_id)));
create policy invites_insert on public.invites for insert to authenticated
  with check (created_by = (select auth.uid())
              and ((trip_id is not null and public.is_trip_member(trip_id))
                   or (group_id is not null and public.is_group_member(group_id))));
create policy invites_update on public.invites for update to authenticated
  using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()));
create policy invites_delete on public.invites for delete to authenticated
  using (created_by = (select auth.uid()));

-- Trip-scoped tables share one pattern: members read; members write their own rows.
-- ideas
create policy ideas_select on public.ideas for select to authenticated using (public.is_trip_member(trip_id));
create policy ideas_insert on public.ideas for insert to authenticated
  with check (public.is_trip_member(trip_id) and created_by = (select auth.uid()));
create policy ideas_update on public.ideas for update to authenticated
  using (public.is_trip_member(trip_id) and (created_by = (select auth.uid()) or public.is_trip_organizer(trip_id)))
  with check (public.is_trip_member(trip_id));
create policy ideas_delete on public.ideas for delete to authenticated
  using (created_by = (select auth.uid()) or public.is_trip_organizer(trip_id));

-- votes
create policy votes_select on public.votes for select to authenticated using (public.is_trip_member(trip_id));
create policy votes_insert on public.votes for insert to authenticated
  with check (public.is_trip_member(trip_id) and user_id = (select auth.uid()));
create policy votes_update on public.votes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.is_trip_member(trip_id));
create policy votes_delete on public.votes for delete to authenticated
  using (user_id = (select auth.uid()));

-- plan_items (content guard in trigger)
create policy plan_select on public.plan_items for select to authenticated using (public.is_trip_member(trip_id));
create policy plan_insert on public.plan_items for insert to authenticated
  with check (public.is_trip_member(trip_id) and created_by = (select auth.uid()));
create policy plan_update on public.plan_items for update to authenticated
  using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id));
create policy plan_delete on public.plan_items for delete to authenticated
  using (public.is_trip_member(trip_id) and (created_by = (select auth.uid()) or public.is_trip_organizer(trip_id)));

-- todos (content guard in trigger)
create policy todos_select on public.todos for select to authenticated using (public.is_trip_member(trip_id));
create policy todos_insert on public.todos for insert to authenticated
  with check (public.is_trip_member(trip_id) and created_by = (select auth.uid()));
create policy todos_update on public.todos for update to authenticated
  using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id));
create policy todos_delete on public.todos for delete to authenticated
  using (public.is_trip_member(trip_id) and (created_by = (select auth.uid()) or public.is_trip_organizer(trip_id)));

-- expenses: creator, payer or organizer can edit
create policy expenses_select on public.expenses for select to authenticated using (public.is_trip_member(trip_id));
create policy expenses_insert on public.expenses for insert to authenticated
  with check (public.is_trip_member(trip_id) and created_by = (select auth.uid())
              and exists (select 1 from public.trip_members tm where tm.trip_id = expenses.trip_id and tm.user_id = expenses.paid_by));
create policy expenses_update on public.expenses for update to authenticated
  using (public.is_trip_member(trip_id)
         and (created_by = (select auth.uid()) or paid_by = (select auth.uid()) or public.is_trip_organizer(trip_id)))
  with check (public.is_trip_member(trip_id)
              and exists (select 1 from public.trip_members tm where tm.trip_id = expenses.trip_id and tm.user_id = expenses.paid_by));
create policy expenses_delete on public.expenses for delete to authenticated
  using (public.is_trip_member(trip_id)
         and (created_by = (select auth.uid()) or paid_by = (select auth.uid()) or public.is_trip_organizer(trip_id)));

-- expense_shares: whoever may edit the parent expense
create or replace function public.can_edit_expense(p_expense_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.expenses e
    where e.id = p_expense_id and public.is_trip_member(e.trip_id)
      and (e.created_by = (select auth.uid()) or e.paid_by = (select auth.uid()) or public.is_trip_organizer(e.trip_id))
  );
$$;
create policy shares_select on public.expense_shares for select to authenticated using (public.is_trip_member(trip_id));
create policy shares_insert on public.expense_shares for insert to authenticated
  with check (public.can_edit_expense(expense_id)
              and exists (select 1 from public.trip_members tm where tm.trip_id = expense_shares.trip_id and tm.user_id = expense_shares.user_id));
create policy shares_update on public.expense_shares for update to authenticated
  using (public.can_edit_expense(expense_id)) with check (public.can_edit_expense(expense_id));
create policy shares_delete on public.expense_shares for delete to authenticated
  using (public.can_edit_expense(expense_id));

-- settlements
create policy settle_select on public.settlements for select to authenticated using (public.is_trip_member(trip_id));
create policy settle_insert on public.settlements for insert to authenticated
  with check (public.is_trip_member(trip_id) and created_by = (select auth.uid())
              and (from_user = (select auth.uid()) or to_user = (select auth.uid()))
              and public.shares_trip_with(from_user) and public.shares_trip_with(to_user));
create policy settle_update on public.settlements for update to authenticated
  using (public.is_trip_member(trip_id) and (from_user = (select auth.uid()) or to_user = (select auth.uid())))
  with check (public.is_trip_member(trip_id) and (from_user = (select auth.uid()) or to_user = (select auth.uid())));

-- location_shares: self only (members can see who is sharing)
create policy ls_select on public.location_shares for select to authenticated using (public.is_trip_member(trip_id));
create policy ls_insert on public.location_shares for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_trip_member(trip_id) and public.is_trip_active(trip_id));
create policy ls_update on public.location_shares for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy ls_delete on public.location_shares for delete to authenticated
  using (user_id = (select auth.uid()));

-- last_locations: self writes, members read
create policy ll_select on public.last_locations for select to authenticated using (public.is_trip_member(trip_id));
create policy ll_insert on public.last_locations for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_trip_member(trip_id));
create policy ll_update on public.last_locations for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.is_trip_member(trip_id));
create policy ll_delete on public.last_locations for delete to authenticated
  using (user_id = (select auth.uid()));

-- sos_alerts
create policy sos_select on public.sos_alerts for select to authenticated using (public.is_trip_member(trip_id));
create policy sos_insert on public.sos_alerts for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_trip_member(trip_id));
create policy sos_update on public.sos_alerts for update to authenticated
  using (user_id = (select auth.uid()) or public.is_trip_organizer(trip_id))
  with check (public.is_trip_member(trip_id));

-- sos_receipts: rows created by the server; recipients set seen / responding
create policy sosr_select on public.sos_receipts for select to authenticated using (public.is_trip_member(trip_id));
create policy sosr_insert on public.sos_receipts for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_trip_member(trip_id));
create policy sosr_update on public.sos_receipts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- memories
create policy mem_select on public.memories for select to authenticated using (public.is_trip_member(trip_id));
create policy mem_insert on public.memories for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_trip_member(trip_id));
create policy mem_update on public.memories for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.is_trip_member(trip_id));
create policy mem_delete on public.memories for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_trip_organizer(trip_id));

-- purchases: read-only for clients
create policy purchases_select on public.purchases for select to authenticated
  using (user_id = (select auth.uid()) or (trip_id is not null and public.is_trip_member(trip_id)));

-- push_tokens, consents: self only
create policy push_all on public.push_tokens for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy consents_select on public.consents for select to authenticated using (user_id = (select auth.uid()));
create policy consents_insert on public.consents for insert to authenticated with check (user_id = (select auth.uid()));
create policy consents_update on public.consents for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Anonymous users get nothing from tables; the web join page uses invite_preview().
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.purchases from authenticated;
revoke insert, delete on public.profiles from authenticated;
