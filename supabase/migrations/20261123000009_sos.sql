-- SOS: recipients' devices confirm delivery (delivered_at) and viewing (seen_at); responding and
-- resolving notify the group. Delivery of the alert itself is done by the sos-dispatch function.

-- Recipients may set their own delivered_at (once), seen_at and responding_at.
create or replace function public.guard_sos_receipt_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_service() then return new; end if;
  if (new.alert_id, new.trip_id, new.user_id) is distinct from (old.alert_id, old.trip_id, old.user_id) then
    raise exception 'Receipts can''t be moved' using errcode = '42501';
  end if;
  if old.delivered_at is not null and new.delivered_at is distinct from old.delivered_at then
    raise exception 'Delivery time is already recorded' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- "I'm on my way" -> tell the sender
create or replace function public.on_sos_receipt_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a public.sos_alerts;
begin
  if new.responding_at is not null and old.responding_at is null then
    select * into a from public.sos_alerts where id = new.alert_id;
    perform public.notify_user(a.user_id, a.trip_id, 'sos_update', 'SOS',
      public.display_name(new.user_id) || ' is on the way',
      jsonb_build_object('screen', 'sos/' || a.id, 'alert_id', a.id, 'type', 'sos_update'));
  end if;
  return new;
end;
$$;
create trigger notify_sos_receipt after update on public.sos_receipts
  for each row execute function public.on_sos_receipt_changed();

-- Resolved -> tell everyone who was alerted
create or replace function public.on_sos_resolved() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.resolved_at is not null and old.resolved_at is null and not new.is_test then
    perform public.notify_trip(new.trip_id, 'sos_update', 'SOS resolved',
      public.display_name(new.user_id) || '’s alert was marked resolved',
      jsonb_build_object('screen', 'sos/' || new.id, 'alert_id', new.id));
  end if;
  return new;
end;
$$;
create trigger notify_sos_resolved after update on public.sos_alerts
  for each row execute function public.on_sos_resolved();

-- Receipts for an alert: one per other trip member (test alerts: only the sender's own row).
create or replace function public.create_sos_receipts(p_alert uuid)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare a public.sos_alerts; n integer;
begin
  select * into a from public.sos_alerts where id = p_alert;
  if not found then return 0; end if;
  insert into public.sos_receipts (id, alert_id, trip_id, user_id)
  select public.natural_id('sosr:' || a.id || ':' || tm.user_id), a.id, a.trip_id, tm.user_id
  from public.trip_members tm
  where tm.trip_id = a.trip_id and (case when a.is_test then tm.user_id = a.user_id else tm.user_id <> a.user_id end)
  on conflict (alert_id, user_id) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.create_sos_receipts(uuid) from anon, authenticated, public;
