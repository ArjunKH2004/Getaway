-- Getaway: calls to edge functions, retention jobs and schedules.
--
-- Edge functions are called with pg_net using two Vault secrets you create once
-- per project (see README):
--   select vault.create_secret('https://<ref>.supabase.co', 'project_url');
--   select vault.create_secret('<a long random string>', 'edge_webhook_secret');
-- The same webhook secret is set as EDGE_WEBHOOK_SECRET for the functions.
-- Everything below degrades gracefully (logs a notice) when pg_net, Vault or
-- pg_cron aren't available, e.g. in plain-Postgres test runs.

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  else
    raise notice 'pg_net not available; edge-function calls from the database are disabled';
  end if;
end;
$$;

create or replace function private.call_edge_function(p_name text, p_body jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if to_regnamespace('net') is null or to_regnamespace('vault') is null then
    raise notice 'pg_net/vault not available; skipped call to %', p_name;
    return;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1'
    into v_url using 'project_url';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1'
    into v_secret using 'edge_webhook_secret';
  if v_url is null or v_secret is null then
    raise notice 'Vault secrets project_url/edge_webhook_secret missing; skipped call to %', p_name;
    return;
  end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 5000)'
    using v_url || '/functions/v1/' || p_name,
          p_body,
          jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret);
end;
$$;

-- SOS: dispatch immediately on insert.
create or replace function private.after_sos_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.call_edge_function('sos-dispatch', jsonb_build_object('alert_id', new.id));
  return null;
end;
$$;

create trigger after_sos_insert
  after insert on public.sos_alerts
  for each row execute function private.after_sos_insert();

-- Notifications: wake the sender once per statement; a cron job retries leftovers.
create or replace function private.after_outbox_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.call_edge_function('send-notifications', '{}'::jsonb);
  return null;
end;
$$;

create trigger after_outbox_insert
  after insert on public.notification_outbox
  for each statement execute function private.after_outbox_insert();

-- ---------------------------------------------------------------------------
-- Retention and housekeeping
-- ---------------------------------------------------------------------------
-- Stop expired shares; delete live-location data 24 h after a trip ends.
create or replace function private.cleanup_location_data()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.location_shares set stopped_at = ends_at
   where stopped_at is null and ends_at <= now();

  delete from public.last_locations l
   using public.location_shares s
   where s.trip_id = l.trip_id and s.user_id = l.user_id
     and s.stopped_at is not null
     and not exists (select 1 from public.location_shares a
                     where a.trip_id = l.trip_id and a.user_id = l.user_id
                       and a.stopped_at is null and a.ends_at > now())
     and s.stopped_at < now() - interval '24 hours';

  delete from public.last_locations l
   where private.trip_ends_at(l.trip_id) < now() - interval '24 hours';
  delete from public.location_shares s
   where private.trip_ends_at(s.trip_id) < now() - interval '24 hours';
end;
$$;

-- Remind members who haven't voted when a vote closes within 3 hours.
create or replace function private.enqueue_vote_deadline_reminders()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in
    select i.* from public.ideas i
    where i.status = 'open' and i.vote_deadline is not null
      and i.deadline_reminded_at is null
      and i.vote_deadline between now() and now() + interval '3 hours'
  loop
    perform private.enqueue_notification(
      'vote_closing', r.trip_id,
      array(select m.user_id from public.trip_members m
            where m.trip_id = r.trip_id
              and not exists (select 1 from public.votes v where v.idea_id = r.id and v.user_id = m.user_id)),
      'Vote closing soon', r.title, jsonb_build_object('idea_id', r.id));
    update public.ideas set deadline_reminded_at = now() where id = r.id;
  end loop;
end;
$$;

-- Atomically claim unsent notifications for one sender run (no double sends).
create or replace function public.claim_notifications(p_limit int default 200)
returns setof public.notification_outbox
language sql
security definer
set search_path = ''
as $$
  update public.notification_outbox o
     set attempts = o.attempts + 1
   where o.id in (select id from public.notification_outbox
                  where sent_at is null and attempts < 5
                  order by created_at
                  limit p_limit
                  for update skip locked)
  returning o.*;
$$;
revoke execute on function public.claim_notifications(int) from public, anon, authenticated;
grant execute on function public.claim_notifications(int) to service_role;

-- Old sent notifications aren't needed.
create or replace function private.cleanup_outbox()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.notification_outbox
   where (sent_at is not null and sent_at < now() - interval '14 days')
      or (attempts >= 5 and created_at < now() - interval '14 days');
$$;

create or replace function private.retry_outbox()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.notification_outbox
             where sent_at is null and attempts < 5 and created_at < now() - interval '1 minute') then
    perform private.call_edge_function('send-notifications', '{}'::jsonb);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Schedules (pg_cron). Skipped automatically where pg_cron isn't installed.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('getaway-cleanup-locations', '*/15 * * * *', 'select private.cleanup_location_data()');
    perform cron.schedule('getaway-vote-reminders',   '*/10 * * * *', 'select private.enqueue_vote_deadline_reminders()');
    perform cron.schedule('getaway-retry-outbox',     '*/2 * * * *',  'select private.retry_outbox()');
    perform cron.schedule('getaway-cleanup-outbox',   '17 3 * * *',   'select private.cleanup_outbox()');
  else
    raise notice 'pg_cron not available; schedules not created';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- PowerSync replication (logical replication publication)
-- Create the replication role separately (see README); it needs no password here.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'powersync') then
    create publication powersync for table
      public.profiles, public.groups, public.group_members, public.trips, public.trip_members,
      public.ideas, public.votes, public.plan_items, public.todos,
      public.expenses, public.expense_shares, public.settlements,
      public.location_shares, public.last_locations, public.sos_alerts, public.sos_receipts,
      public.memories, public.user_entitlements, public.notification_prefs;
  end if;
end;
$$;
