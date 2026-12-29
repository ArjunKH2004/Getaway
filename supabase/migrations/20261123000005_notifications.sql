-- Push notifications: triggers enqueue rows in a server-only outbox; the `push-send` edge function
-- (Database Webhook on insert + a 1-minute cron backstop) delivers them through the Expo Push Service.
-- SOS uses its own high-priority path (sos-dispatch).

create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  trip_id uuid references public.trips (id) on delete cascade,
  type text not null check (type in ('member_joined','idea_added','vote_closing','plan_changed','todo_assigned',
                                     'expense_added','settle_reminder','settlement_paid','sos','sos_update')),
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  dedupe_key text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  attempts integer not null default 0,
  error text
);
create index on public.notification_outbox (user_id);
create index on public.notification_outbox (trip_id);
create index on public.notification_outbox (sent_at) where sent_at is null;
create unique index notification_outbox_dedupe on public.notification_outbox (dedupe_key) where dedupe_key is not null;
alter table public.notification_outbox enable row level security;
alter table public.notification_outbox force row level security;
-- No policies: clients can't read or write the outbox.
revoke all on public.notification_outbox from anon, authenticated;

-- Server-only bookkeeping for vote reminders (not part of the client schema).
alter table public.ideas add column if not exists reminded_at timestamptz;

-- Client push tokens: self-only (RLS from core migration). Make them syncable for "my devices".
alter publication powersync add table public.push_tokens;

create or replace function public.display_name(p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select nullif(p.display_name, '') from public.profiles p where p.id = p_user), 'Someone');
$$;

-- Queue one notification for every trip member except the actor (and optional extra exclusions).
create or replace function public.notify_trip(
  p_trip uuid, p_type text, p_title text, p_body text, p_data jsonb default '{}'::jsonb,
  p_exclude uuid default null, p_dedupe_window interval default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := (select auth.uid());
  bucket text := case when p_dedupe_window is null then null
                      else floor(extract(epoch from now()) / extract(epoch from p_dedupe_window))::text end;
begin
  insert into public.notification_outbox (user_id, trip_id, type, title, body, data, dedupe_key)
  select tm.user_id, p_trip, p_type, p_title, p_body, p_data || jsonb_build_object('trip_id', p_trip, 'type', p_type),
         case when bucket is null then null else p_type || ':' || p_trip || ':' || tm.user_id || ':' || bucket end
  from public.trip_members tm
  where tm.trip_id = p_trip
    and tm.user_id is distinct from actor
    and tm.user_id is distinct from p_exclude
  on conflict (dedupe_key) where dedupe_key is not null do nothing;
end;
$$;
revoke execute on function public.notify_trip(uuid, text, text, text, jsonb, uuid, interval) from anon, authenticated, public;

create or replace function public.notify_user(p_user uuid, p_trip uuid, p_type text, p_title text, p_body text, p_data jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null or p_user = (select auth.uid()) then return; end if;
  insert into public.notification_outbox (user_id, trip_id, type, title, body, data)
  values (p_user, p_trip, p_type, p_title, p_body, p_data || jsonb_build_object('trip_id', p_trip, 'type', p_type));
end;
$$;
revoke execute on function public.notify_user(uuid, uuid, text, text, text, jsonb) from anon, authenticated, public;

-- Someone joined a trip
create or replace function public.on_trip_member_added() returns trigger
language plpgsql security definer set search_path = '' as $$
declare t public.trips;
begin
  select * into t from public.trips where id = new.trip_id;
  -- skip the organizer's own bootstrap row
  if new.role = 'organizer' and new.user_id = t.created_by then return new; end if;
  perform public.notify_trip(new.trip_id, 'member_joined',
    t.name, public.display_name(new.user_id) || ' joined the trip', jsonb_build_object('screen', 'people'), new.user_id);
  return new;
end;
$$;
create trigger notify_member_added after insert on public.trip_members
  for each row execute function public.on_trip_member_added();

-- New idea to vote on
create or replace function public.on_idea_added() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.notify_trip(new.trip_id, 'idea_added',
    (select name from public.trips where id = new.trip_id),
    public.display_name(new.created_by) || ' added an idea: ' || left(new.title, 80) || '. Vote now',
    jsonb_build_object('screen', 'ideas', 'idea_id', new.id),
    null, interval '5 minutes');   -- pasting a list of 10 ideas sends one notification
  return new;
end;
$$;
create trigger notify_idea_added after insert on public.ideas
  for each row execute function public.on_idea_added();

-- Plan changed (collapsed to at most one notification per member per trip every 15 minutes)
create or replace function public.on_plan_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare trip uuid := coalesce(new.trip_id, old.trip_id);
begin
  -- Pure reorders inside a day don't notify
  if tg_op = 'UPDATE' and new.day is not distinct from old.day
     and (new.title, new.time, new.place_name) is not distinct from (old.title, old.time, old.place_name) then
    return new;
  end if;
  perform public.notify_trip(trip, 'plan_changed',
    (select name from public.trips where id = trip),
    public.display_name((select auth.uid())) || ' updated the plan',
    jsonb_build_object('screen', 'plan'), null, interval '15 minutes');
  return coalesce(new, old);
end;
$$;
create trigger notify_plan_changed after insert or update or delete on public.plan_items
  for each row execute function public.on_plan_changed();

-- To-do assigned to you
create or replace function public.on_todo_assigned() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.assignee_id is not null and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id) then
    perform public.notify_user(new.assignee_id, new.trip_id, 'todo_assigned',
      (select name from public.trips where id = new.trip_id),
      public.display_name((select auth.uid())) || ' asked you to: ' || left(new.title, 100),
      jsonb_build_object('screen', 'todos', 'todo_id', new.id));
  end if;
  return new;
end;
$$;
create trigger notify_todo_assigned after insert or update on public.todos
  for each row execute function public.on_todo_assigned();

-- Vote reminders: called by the `vote-reminders` edge function on a schedule (every 15 min).
-- Reminds members who haven't voted on ideas whose deadline is within the next 3 hours.
create or replace function public.queue_vote_reminders() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare n integer;
begin
  with due as (
    update public.ideas i set reminded_at = now()
    where i.vote_deadline is not null and i.reminded_at is null
      and i.vote_deadline > now() and i.vote_deadline <= now() + interval '3 hours'
      and i.status = 'open'
    returning i.*
  ), ins as (
    insert into public.notification_outbox (user_id, trip_id, type, title, body, data)
    select tm.user_id, d.trip_id, 'vote_closing', t.name,
           'Voting closes soon: ' || left(d.title, 80),
           jsonb_build_object('screen', 'ideas', 'idea_id', d.id, 'trip_id', d.trip_id, 'type', 'vote_closing')
    from due d
    join public.trips t on t.id = d.trip_id
    join public.trip_members tm on tm.trip_id = d.trip_id
    where not exists (select 1 from public.votes v where v.idea_id = d.id and v.user_id = tm.user_id)
    returning 1
  )
  select count(*) into n from ins;
  return n;
end;
$$;
revoke execute on function public.queue_vote_reminders() from anon, authenticated, public;
