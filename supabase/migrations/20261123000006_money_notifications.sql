-- Expense / settlement notifications and the "Remind" action.
-- Getaway never sends UPI collect requests: a reminder is a push with the payee's UPI details.

-- Expense added that involves you (one per person per expense).
create or replace function public.on_expense_share_added() returns trigger
language plpgsql security definer set search_path = '' as $$
declare e public.expenses;
begin
  select * into e from public.expenses where id = new.expense_id;
  if new.user_id = e.paid_by then return new; end if;
  insert into public.notification_outbox (user_id, trip_id, type, title, body, data, dedupe_key)
  select new.user_id, new.trip_id, 'expense_added', t.name,
         public.display_name(e.paid_by) || ' paid for ' || left(e.description, 60),
         jsonb_build_object('screen', 'expenses', 'trip_id', new.trip_id, 'type', 'expense_added', 'expense_id', e.id),
         'expense:' || e.id || ':' || new.user_id
  from public.trips t where t.id = new.trip_id
    and new.user_id is distinct from (select auth.uid())
  on conflict (dedupe_key) where dedupe_key is not null do nothing;
  return new;
end;
$$;
create trigger notify_expense_share after insert on public.expense_shares
  for each row execute function public.on_expense_share_added();

-- Payer marked a settlement paid -> tell the receiver to confirm. Receiver confirmed -> tell the payer.
create or replace function public.on_settlement_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare trip_name text := (select name from public.trips where id = new.trip_id);
begin
  if new.status = 'paid' and (tg_op = 'INSERT' or old.status is distinct from 'paid') then
    perform public.notify_user(new.to_user, new.trip_id, 'settlement_paid', trip_name,
      public.display_name(new.from_user) || ' says they paid you. Tap to confirm.',
      jsonb_build_object('screen', 'expenses', 'settlement_id', new.id));
  elsif new.status = 'confirmed' and (tg_op = 'INSERT' or old.status is distinct from 'confirmed') then
    perform public.notify_user(new.from_user, new.trip_id, 'settlement_paid', trip_name,
      public.display_name(new.to_user) || ' confirmed your payment.',
      jsonb_build_object('screen', 'expenses', 'settlement_id', new.id));
  end if;
  return new;
end;
$$;
create trigger notify_settlement after insert or update on public.settlements
  for each row execute function public.on_settlement_changed();

-- "Remind": the person who is owed nudges the person who owes. Max once per 12 hours per pair.
create or replace function public.remind_payment(p_trip uuid, p_from uuid)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  owed bigint;
  vpa text;
  bucket text := floor(extract(epoch from now()) / 43200)::text;
  inserted int;
begin
  if me is null or not public.is_trip_member(p_trip) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.trip_members where trip_id = p_trip and user_id = p_from) then
    raise exception 'Not on this trip' using errcode = '42501';
  end if;
  select b.net_paise into owed from public.trip_balances(p_trip) b where b.user_id = p_from and b.currency = 'INR';
  if coalesce(owed, 0) >= 0 then return false; end if;   -- they don't owe anything
  select upi_vpa into vpa from public.profile_contacts where id = me;
  insert into public.notification_outbox (user_id, trip_id, type, title, body, data, dedupe_key)
  values (p_from, p_trip, 'settle_reminder', (select name from public.trips where id = p_trip),
          public.display_name(me) || ' sent a reminder to settle up' || case when vpa is not null then ' (UPI: ' || vpa || ')' else '' end,
          jsonb_build_object('screen', 'expenses', 'trip_id', p_trip, 'type', 'settle_reminder', 'to_user', me),
          'remind:' || p_trip || ':' || me || ':' || p_from || ':' || bucket)
  on conflict (dedupe_key) where dedupe_key is not null do nothing;
  get diagnostics inserted = row_count;
  return inserted > 0;
end;
$$;
revoke execute on function public.remind_payment(uuid, uuid) from anon, public;
grant execute on function public.remind_payment(uuid, uuid) to authenticated;
