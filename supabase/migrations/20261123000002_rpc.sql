-- RPCs: invite preview (public), accept invite, authoritative balances.

-- Public preview for the join page. Returns only what the join screen shows.
create or replace function public.invite_preview(p_code text)
returns table (
  kind text, group_id uuid, group_name text, trip_id uuid, trip_name text,
  destination_name text, start_date date, end_date date, dates_fixed boolean,
  organizer_name text, member_count integer, valid boolean
)
language plpgsql stable security definer set search_path = '' as $$
declare inv public.invites;
begin
  select * into inv from public.invites i where i.code = p_code;
  if not found then return; end if;

  return query
  select
    case when inv.trip_id is not null then 'trip' else 'group' end,
    g.id, g.name, t.id, t.name, t.destination_name, t.start_date, t.end_date, coalesce(t.dates_fixed, false),
    p.display_name,
    case when inv.trip_id is not null
      then (select count(*)::int from public.trip_members tm where tm.trip_id = inv.trip_id)
      else (select count(*)::int from public.group_members gm where gm.group_id = g.id) end,
    (inv.revoked_at is null
      and (inv.expires_at is null or inv.expires_at > now())
      and (inv.max_uses is null or inv.uses < inv.max_uses))
  from public.groups g
  left join public.trips t on t.id = inv.trip_id
  left join public.profiles p on p.id = inv.created_by
  where g.id = coalesce(inv.group_id, (select tt.group_id from public.trips tt where tt.id = inv.trip_id));
end;
$$;
grant execute on function public.invite_preview(text) to anon, authenticated;

-- Join a group or trip with a code. Trip invites add the person as a trip guest
-- (and NOT to the group); group invites add them to the group.
create or replace function public.accept_invite(p_code text)
returns table (group_id uuid, trip_id uuid)
language plpgsql volatile security definer set search_path = '' as $$
declare
  inv public.invites;
  uid uuid := (select auth.uid());
  gid uuid;
begin
  if uid is null then raise exception 'Sign in to join' using errcode = '42501'; end if;
  if not coalesce((select p.is_adult_confirmed from public.profiles p where p.id = uid), false) then
    raise exception 'Confirm you are 18 or older to join' using errcode = '42501';
  end if;

  select * into inv from public.invites i where i.code = p_code for update;
  if not found then raise exception 'This invite link is not valid' using errcode = 'P0002'; end if;
  if inv.revoked_at is not null or (inv.expires_at is not null and inv.expires_at <= now())
     or (inv.max_uses is not null and inv.uses >= inv.max_uses) then
    raise exception 'This invite link has expired' using errcode = '22023';
  end if;

  if inv.trip_id is not null then
    select t.group_id into gid from public.trips t where t.id = inv.trip_id;
    if not exists (select 1 from public.trip_members tm where tm.trip_id = inv.trip_id and tm.user_id = uid) then
      insert into public.trip_members (trip_id, user_id, role, invited_by)
      values (inv.trip_id, uid, 'member', inv.created_by);
      update public.invites set uses = uses + 1 where id = inv.id;
    end if;
  else
    gid := inv.group_id;
    if not exists (select 1 from public.group_members gm where gm.group_id = gid and gm.user_id = uid) then
      insert into public.group_members (group_id, user_id, role) values (gid, uid, 'member');
      update public.invites set uses = uses + 1 where id = inv.id;
    end if;
  end if;

  return query select gid, inv.trip_id;
end;
$$;
revoke execute on function public.accept_invite(text) from anon, public;
grant execute on function public.accept_invite(text) to authenticated;

-- Authoritative balances per member and currency (mirrors src/lib/money.ts computeBalances).
-- Positive = is owed money; negative = owes money.
-- Expenses whose shares don't add up exactly are excluded and reported by trip_expense_problems().
-- Settlements count once the payer marks them paid (status paid or confirmed).
create or replace function public.trip_balances(p_trip_id uuid)
returns table (user_id uuid, currency text, net_paise bigint)
language sql stable security definer set search_path = '' as $$
  with valid_expenses as (
    select e.* from public.expenses e
    where e.trip_id = p_trip_id
      and e.amount_paise = (select coalesce(sum(s.amount_paise), 0) from public.expense_shares s where s.expense_id = e.id)
  ),
  movements as (
    select e.paid_by as user_id, e.currency, e.amount_paise as amt from valid_expenses e
    union all
    select s.user_id, e.currency, -s.amount_paise from public.expense_shares s join valid_expenses e on e.id = s.expense_id
    union all
    select st.from_user, st.currency, st.amount_paise from public.settlements st
      where st.trip_id = p_trip_id and st.status in ('paid', 'confirmed')
    union all
    select st.to_user, st.currency, -st.amount_paise from public.settlements st
      where st.trip_id = p_trip_id and st.status in ('paid', 'confirmed')
  )
  select m.user_id, m.currency, sum(m.amt)::bigint
  from movements m
  where public.is_trip_member(p_trip_id) or public.is_service()
  group by m.user_id, m.currency
  order by m.currency, m.user_id;
$$;
grant execute on function public.trip_balances(uuid) to authenticated;

create or replace function public.trip_expense_problems(p_trip_id uuid)
returns table (expense_id uuid, amount_paise bigint, shares_paise bigint)
language sql stable security definer set search_path = '' as $$
  select e.id, e.amount_paise, coalesce(sum(s.amount_paise), 0)::bigint
  from public.expenses e left join public.expense_shares s on s.expense_id = e.id
  where e.trip_id = p_trip_id and (public.is_trip_member(p_trip_id) or public.is_service())
  group by e.id
  having e.amount_paise <> coalesce(sum(s.amount_paise), 0);
$$;
grant execute on function public.trip_expense_problems(uuid) to authenticated;

-- Retention: delete live positions and shares 24 h after a trip ends (called daily by an edge function / pg_cron).
create or replace function public.purge_expired_locations()
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare n integer := 0; m integer := 0;
begin
  delete from public.last_locations ll using public.trips t
  where t.id = ll.trip_id
    and (public.trip_stage(t) = 'completed')
    and coalesce(t.end_date, current_date) + 2 <= (now() at time zone t.timezone)::date;
  get diagnostics n = row_count;
  delete from public.location_shares ls using public.trips t
  where t.id = ls.trip_id
    and (public.trip_stage(t) = 'completed')
    and coalesce(t.end_date, current_date) + 2 <= (now() at time zone t.timezone)::date;
  get diagnostics m = row_count;
  return n + m;
end;
$$;
revoke execute on function public.purge_expired_locations() from anon, authenticated, public;
