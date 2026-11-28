-- Getaway: triggers and RPCs.
-- Creation flows use plain inserts + triggers (so they work through PowerSync's
-- offline upload queue). Joining, balances and payee lookup are RPCs (online).

-- Is this change coming from the server rather than an app user?
-- App requests (PostgREST, PowerSync uploads) always carry a JWT whose role is
-- 'authenticated' or 'anon'. Migrations, cron jobs, the auth service, and edge
-- functions using the service key don't. This deliberately doesn't use
-- current_user, which is the function owner inside SECURITY DEFINER triggers.
create or replace function private.is_privileged()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.role(), '') not in ('authenticated', 'anon');
$$;

-- ---------------------------------------------------------------------------
-- New auth user -> profile
-- ---------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Traveller');
  insert into public.profiles (id, display_name, is_adult_confirmed)
  values (new.id, left(v_name, 80),
          coalesce((new.raw_user_meta_data ->> 'is_adult_confirmed')::boolean, false))
  on conflict (id) do nothing;
  insert into public.notification_prefs (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Profile name/avatar changes -> denormalized copies on trip_members
create or replace function private.propagate_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.display_name is distinct from old.display_name
     or new.avatar_path is distinct from old.avatar_path then
    update public.trip_members
       set display_name = new.display_name, avatar_path = new.avatar_path
     where user_id = new.id;
    update public.group_members
       set display_name = new.display_name, avatar_path = new.avatar_path
     where user_id = new.id;
  end if;
  return new;
end;
$$;

create trigger propagate_profile
  after update on public.profiles
  for each row execute function private.propagate_profile();

-- ---------------------------------------------------------------------------
-- Groups and trips
-- ---------------------------------------------------------------------------
create or replace function private.before_group_member_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select p.display_name, p.avatar_path into new.display_name, new.avatar_path
  from public.profiles p where p.id = new.user_id;
  new.display_name := coalesce(new.display_name, '');
  return new;
end;
$$;

create trigger before_group_member_insert
  before insert on public.group_members
  for each row execute function private.before_group_member_insert();

create or replace function private.on_group_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.created_by is not null then
    insert into public.group_members (group_id, user_id, role)
    values (new.id, new.created_by, 'owner')
    on conflict (group_id, user_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger on_group_created
  after insert on public.groups
  for each row execute function private.on_group_created();

create or replace function private.protect_trip_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_privileged() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.pass_active := false;
    new.member_limit := 15;
    new.created_by := auth.uid();
  else
    new.pass_active := old.pass_active;
    new.member_limit := old.member_limit;
    new.created_by := old.created_by;
    new.group_id := old.group_id;  -- trips don't move between groups
  end if;
  return new;
end;
$$;

create trigger protect_trip_columns
  before insert or update on public.trips
  for each row execute function private.protect_trip_columns();

create or replace function private.on_trip_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.created_by is not null then
    insert into public.trip_members (trip_id, user_id, role, invited_by)
    values (new.id, new.created_by, 'organizer', null)
    on conflict (trip_id, user_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger on_trip_created
  after insert on public.trips
  for each row execute function private.on_trip_created();

-- trip_members: fill names, enforce member limit and group membership
create or replace function private.before_trip_member_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trip public.trips%rowtype;
  v_count int;
begin
  select * into v_trip from public.trips where id = new.trip_id;

  select count(*) into v_count from public.trip_members where trip_id = new.trip_id;
  if v_count >= (case when v_trip.pass_active then greatest(v_trip.member_limit, 30)
                      else v_trip.member_limit end) then
    raise exception 'This trip is full (% members)', v_count
      using errcode = 'P0001', hint = 'trip_full';
  end if;

  -- Trip members must belong to the trip's group (join_with_invite adds them first).
  insert into public.group_members (group_id, user_id, role)
  values (v_trip.group_id, new.user_id, 'member')
  on conflict (group_id, user_id) do nothing;

  select p.display_name, p.avatar_path into new.display_name, new.avatar_path
  from public.profiles p where p.id = new.user_id;
  new.display_name := coalesce(new.display_name, '');
  return new;
end;
$$;

create trigger before_trip_member_insert
  before insert on public.trip_members
  for each row execute function private.before_trip_member_insert();

-- Organizers may only add people who are already in the trip's group.
create or replace function private.check_trip_member_added_from_group()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.is_privileged() or new.user_id = auth.uid() or auth.uid() is null then
    return new;
  end if;
  if not exists (
    select 1 from public.group_members gm
    join public.trips t on t.group_id = gm.group_id
    where t.id = new.trip_id and gm.user_id = new.user_id) then
    raise exception 'People must join the group before being added to a trip'
      using errcode = 'P0001', hint = 'not_in_group';
  end if;
  return new;
end;
$$;

-- Runs before before_trip_member_insert (triggers fire in name order).
create trigger a_check_trip_member_from_group
  before insert on public.trip_members
  for each row execute function private.check_trip_member_added_from_group();

-- Never leave a trip without an organizer.
create or replace function private.keep_an_organizer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trip uuid := coalesce(old.trip_id, new.trip_id);
begin
  if old.role = 'organizer'
     and (tg_op = 'DELETE' or new.role <> 'organizer')
     and not exists (select 1 from public.trip_members
                     where trip_id = v_trip and role = 'organizer' and id <> old.id)
     and exists (select 1 from public.trips where id = v_trip) then
    raise exception 'A trip needs at least one organizer. Make someone else organizer first.'
      using errcode = 'P0001', hint = 'last_organizer';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger keep_an_organizer
  before update or delete on public.trip_members
  for each row execute function private.keep_an_organizer();

-- ---------------------------------------------------------------------------
-- Ideas and votes
-- ---------------------------------------------------------------------------
-- Copy trip_id from the parent row so policies can't be fooled.
create or replace function private.set_trip_from_idea()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select trip_id into new.trip_id from public.ideas where id = new.idea_id;
  return new;
end;
$$;

create trigger set_trip_from_idea
  before insert or update on public.votes
  for each row execute function private.set_trip_from_idea();

-- Only organizers (or the system) set ideas to agreed/rejected.
create or replace function private.protect_idea_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_privileged() or private.is_trip_organizer(new.trip_id) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'open';
  elsif new.status is distinct from old.status
        and new.status in ('agreed', 'rejected')
        and current_setting('getaway.system_update', true) is distinct from 'on' then
    new.status := old.status;
  end if;
  new.deadline_reminded_at := case when tg_op = 'INSERT' then null else old.deadline_reminded_at end;
  return new;
end;
$$;

create trigger protect_idea_status
  before insert or update on public.ideas
  for each row execute function private.protect_idea_status();

-- Agreed = majority of trip members voted yes. Change the rule here only.
create or replace function private.idea_is_agreed(p_idea uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*) from public.votes where idea_id = p_idea and value = 1) * 2
       > (select count(*) from public.trip_members m
          join public.ideas i on i.trip_id = m.trip_id
          where i.id = p_idea);
$$;

create or replace function private.after_vote_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_idea uuid := coalesce(new.idea_id, old.idea_id);
  v_agreed boolean := private.idea_is_agreed(v_idea);
begin
  perform set_config('getaway.system_update', 'on', true);
  update public.ideas
     set status = case when v_agreed then 'agreed' else 'open' end
   where id = v_idea
     and status in ('open', 'agreed')
     and status is distinct from case when v_agreed then 'agreed' else 'open' end;
  perform set_config('getaway.system_update', 'off', true);
  return null;
end;
$$;

create trigger after_vote_change
  after insert or update or delete on public.votes
  for each row execute function private.after_vote_change();

-- Adding an idea to the plan marks it planned.
create or replace function private.after_plan_item_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.idea_id is not null then
    perform set_config('getaway.system_update', 'on', true);
    update public.ideas set status = 'planned'
     where id = new.idea_id and trip_id = new.trip_id and status <> 'planned';
    perform set_config('getaway.system_update', 'off', true);
  end if;
  return null;
end;
$$;

create trigger after_plan_item_insert
  after insert on public.plan_items
  for each row execute function private.after_plan_item_insert();

-- Todos: assignee must be on the trip; track who completed it
create or replace function private.before_todo_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.assignee_id is not null and not private.user_in_trip(new.trip_id, new.assignee_id) then
    raise exception 'Assignee is not on this trip' using errcode = 'P0001', hint = 'not_trip_member';
  end if;
  if new.done_at is not null and (tg_op = 'INSERT' or old.done_at is null) then
    new.done_by := coalesce(auth.uid(), new.done_by);
  elsif new.done_at is null then
    new.done_by := null;
  end if;
  return new;
end;
$$;

create trigger before_todo_write
  before insert or update on public.todos
  for each row execute function private.before_todo_write();

-- ---------------------------------------------------------------------------
-- Expenses
-- ---------------------------------------------------------------------------
create or replace function private.set_trip_from_expense()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select trip_id into new.trip_id from public.expenses where id = new.expense_id;
  -- user_id becomes null when a former member's account is deleted.
  if new.user_id is not null and not private.user_in_trip(new.trip_id, new.user_id) then
    raise exception 'Expense participant is not on this trip'
      using errcode = 'P0001', hint = 'not_trip_member';
  end if;
  return new;
end;
$$;

create trigger set_trip_from_expense
  before insert or update on public.expense_shares
  for each row execute function private.set_trip_from_expense();

create or replace function private.protect_expense_trip()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_privileged() then
    new.trip_id := old.trip_id;
    new.created_by := old.created_by;
  end if;
  return new;
end;
$$;

create trigger protect_expense_trip
  before update on public.expenses
  for each row execute function private.protect_expense_trip();

-- Save an expense and its shares atomically, with validation.
-- p_expense: {id?, trip_id, description, amount_paise, currency?, paid_by, split_type?, spent_on?, receipt_path?}
-- p_shares:  [{user_id, amount_paise, shares?}, ...]  -- must sum to amount_paise
create or replace function public.save_expense(p_expense jsonb, p_shares jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id     uuid := coalesce((p_expense ->> 'id')::uuid, gen_random_uuid());
  v_amount bigint := (p_expense ->> 'amount_paise')::bigint;
  v_sum    bigint;
  v_exists boolean;
begin
  if jsonb_typeof(p_shares) <> 'array' or jsonb_array_length(p_shares) = 0 then
    raise exception 'An expense needs at least one participant' using errcode = '22023';
  end if;
  select coalesce(sum((s ->> 'amount_paise')::bigint), 0) into v_sum
  from jsonb_array_elements(p_shares) s;
  if v_sum <> v_amount then
    raise exception 'Shares add up to % paise but the expense is % paise', v_sum, v_amount
      using errcode = '22023', hint = 'shares_mismatch';
  end if;

  select exists (select 1 from public.expenses where id = v_id) into v_exists;
  if v_exists then
    update public.expenses set
      description  = p_expense ->> 'description',
      amount_paise = v_amount,
      currency     = coalesce(p_expense ->> 'currency', 'INR'),
      paid_by      = (p_expense ->> 'paid_by')::uuid,
      split_type   = coalesce(p_expense ->> 'split_type', 'equal'),
      spent_on     = (p_expense ->> 'spent_on')::date,
      receipt_path = p_expense ->> 'receipt_path'
    where id = v_id;
    if not found then
      raise exception 'You can''t edit this expense' using errcode = '42501';
    end if;
    delete from public.expense_shares where expense_id = v_id;
  else
    insert into public.expenses (id, trip_id, description, amount_paise, currency, paid_by,
                                 split_type, spent_on, receipt_path, created_by)
    values (v_id, (p_expense ->> 'trip_id')::uuid, p_expense ->> 'description', v_amount,
            coalesce(p_expense ->> 'currency', 'INR'), (p_expense ->> 'paid_by')::uuid,
            coalesce(p_expense ->> 'split_type', 'equal'), (p_expense ->> 'spent_on')::date,
            p_expense ->> 'receipt_path', auth.uid());
  end if;

  insert into public.expense_shares (expense_id, trip_id, user_id, amount_paise, shares)
  select v_id, (p_expense ->> 'trip_id')::uuid, (s ->> 'user_id')::uuid,
         (s ->> 'amount_paise')::bigint, (s ->> 'shares')::int
  from jsonb_array_elements(p_shares) s;

  return v_id;
end;
$$;

-- Per-person balances by currency. net > 0 = is owed money; net < 0 = owes.
-- Expenses whose shares don't add up are excluded (and listed by expense_issues).
create or replace function public.trip_balances(p_trip uuid)
returns table (user_id uuid, currency text, paid_paise bigint, share_paise bigint,
               sent_paise bigint, received_paise bigint, net_paise bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with valid_expenses as (
    select e.* from public.expenses e
    where e.trip_id = p_trip
      and e.amount_paise = (select coalesce(sum(s.amount_paise), 0)
                            from public.expense_shares s where s.expense_id = e.id)
  ),
  ledger as (
      select paid_by as user_id, currency, amount_paise as paid, 0::bigint as share_amt, 0::bigint as sent, 0::bigint as received
      from valid_expenses
    union all
    select s.user_id, e.currency, 0, s.amount_paise, 0, 0
      from public.expense_shares s join valid_expenses e on e.id = s.expense_id
    union all
    select from_user, currency, 0, 0, amount_paise, 0
      from public.settlements where trip_id = p_trip and status in ('paid', 'confirmed')
    union all
    select to_user, currency, 0, 0, 0, amount_paise
      from public.settlements where trip_id = p_trip and status in ('paid', 'confirmed')
  )
  select l.user_id, l.currency,
         sum(paid)::bigint, sum(share_amt)::bigint, sum(sent)::bigint, sum(received)::bigint,
         (sum(paid) - sum(share_amt) + sum(sent) - sum(received))::bigint
  from ledger l
  where private.is_trip_member(p_trip)
  group by l.user_id, l.currency
  order by l.currency, 7;
$$;

-- Expenses that are excluded from balances because shares don't match.
create or replace function public.expense_issues(p_trip uuid)
returns table (expense_id uuid, amount_paise bigint, shares_paise bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select e.id, e.amount_paise, coalesce(sum(s.amount_paise), 0)::bigint
  from public.expenses e
  left join public.expense_shares s on s.expense_id = e.id
  where e.trip_id = p_trip
  group by e.id, e.amount_paise
  having e.amount_paise <> coalesce(sum(s.amount_paise), 0);
$$;

-- Fewest-payments suggestion (greedy: largest debtor pays largest creditor).
create or replace function public.suggest_settlements(p_trip uuid)
returns table (from_user uuid, to_user uuid, currency text, amount_paise bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_variable
declare
  v_currency text;
  v_users uuid[];
  v_nets bigint[];
  v_di int;
  v_ci int;
  v_amt bigint;
  i int;
begin
  if not private.is_trip_member(p_trip) then
    return;
  end if;
  for v_currency in
    select distinct b.currency from public.trip_balances(p_trip) b
    where b.net_paise <> 0 and b.user_id is not null
  loop
    select array_agg(b.user_id order by b.user_id), array_agg(b.net_paise order by b.user_id)
      into v_users, v_nets
    from public.trip_balances(p_trip) b
    where b.currency = v_currency and b.net_paise <> 0 and b.user_id is not null;

    loop
      v_di := null;
      v_ci := null;
      for i in 1 .. coalesce(array_length(v_users, 1), 0) loop
        if v_nets[i] < 0 and (v_di is null or v_nets[i] < v_nets[v_di]) then v_di := i; end if;
        if v_nets[i] > 0 and (v_ci is null or v_nets[i] > v_nets[v_ci]) then v_ci := i; end if;
      end loop;
      exit when v_di is null or v_ci is null;
      v_amt := least(-v_nets[v_di], v_nets[v_ci]);
      from_user := v_users[v_di];
      to_user := v_users[v_ci];
      currency := v_currency;
      amount_paise := v_amt;
      return next;
      v_nets[v_di] := v_nets[v_di] + v_amt;
      v_nets[v_ci] := v_nets[v_ci] - v_amt;
    end loop;
  end loop;
end;
$$;

-- UPI IDs of a trip's members, for the settle-up screen (never synced offline).
create or replace function public.get_trip_payees(p_trip uuid)
returns table (user_id uuid, display_name text, upi_vpa text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, m.display_name, pp.upi_vpa
  from public.trip_members m
  left join public.profile_private pp on pp.id = m.user_id
  where m.trip_id = p_trip and private.is_trip_member(p_trip);
$$;

-- Settlement state machine:
--   initiated -> paid (payer) -> confirmed (receiver); either party may cancel
--   before confirmation. Amount and parties are fixed once created.
create or replace function private.settlement_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if private.is_privileged() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.method = 'upi' and new.status not in ('initiated', 'paid') then
      raise exception 'A new UPI settlement must start as initiated or paid' using errcode = 'P0001';
    end if;
    -- Cash recorded by the receiver can be created as confirmed.
    if new.status = 'confirmed' and v_uid <> new.to_user then
      raise exception 'Only the person who received the money can confirm it' using errcode = 'P0001';
    end if;
    if new.status = 'paid' and v_uid <> new.from_user then
      raise exception 'Only the payer can mark a payment as paid' using errcode = 'P0001';
    end if;
    new.paid_at := case when new.status in ('paid', 'confirmed') then now() end;
    new.confirmed_at := case when new.status = 'confirmed' then now() end;
    new.created_by := v_uid;
    return new;
  end if;

  if new.from_user <> old.from_user or new.to_user <> old.to_user
     or new.amount_paise <> old.amount_paise or new.currency <> old.currency
     or new.trip_id <> old.trip_id then
    raise exception 'Settlement amount and people can''t be changed; cancel and create a new one'
      using errcode = 'P0001';
  end if;

  if new.status is distinct from old.status then
    if old.status in ('confirmed', 'cancelled') then
      raise exception 'This settlement is already %', old.status using errcode = 'P0001';
    elsif new.status = 'paid' then
      if v_uid <> old.from_user then
        raise exception 'Only the payer can mark a payment as paid' using errcode = 'P0001';
      end if;
      new.paid_at := now();
    elsif new.status = 'confirmed' then
      if v_uid <> old.to_user then
        raise exception 'Only the person who received the money can confirm it' using errcode = 'P0001';
      end if;
      new.confirmed_at := now();
      new.paid_at := coalesce(old.paid_at, now());
    elsif new.status = 'initiated' then
      raise exception 'A settlement can''t go back to initiated' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger settlement_transition
  before insert or update on public.settlements
  for each row execute function private.settlement_transition();

-- ---------------------------------------------------------------------------
-- Live location and SOS
-- ---------------------------------------------------------------------------
-- End of the trip's last day, in the trip's time zone.
create or replace function private.trip_ends_at(p_trip uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select case when t.end_date is null then null
              else ((t.end_date + 1)::timestamp at time zone t.timezone) end
  from public.trips t where t.id = p_trip;
$$;

-- Shares stop automatically: clamp to trip end (or 24 h when dates aren't set).
create or replace function private.before_location_share_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cap timestamptz := coalesce(private.trip_ends_at(new.trip_id), now() + interval '24 hours');
begin
  if tg_op = 'UPDATE' then
    new.started_at := old.started_at;
    new.trip_id := old.trip_id;
    new.user_id := old.user_id;
    if old.stopped_at is not null then
      new.stopped_at := old.stopped_at;  -- a stopped share stays stopped; start a new one
    end if;
  end if;
  new.ends_at := least(new.ends_at, v_cap);
  if new.ends_at <= new.started_at then
    raise exception 'This trip has already ended' using errcode = 'P0001', hint = 'trip_ended';
  end if;
  return new;
end;
$$;

create trigger before_location_share_write
  before insert or update on public.location_shares
  for each row execute function private.before_location_share_write();

-- Withdrawing a share removes your last position immediately.
create or replace function private.after_location_share_stopped()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.stopped_at is not null and old.stopped_at is null then
    delete from public.last_locations where trip_id = new.trip_id and user_id = new.user_id;
  end if;
  return null;
end;
$$;

create trigger after_location_share_stopped
  after update on public.location_shares
  for each row execute function private.after_location_share_stopped();

-- SOS rows: only the resolution fields may change after creation.
create or replace function private.protect_sos_alert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_privileged() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.resolved_at := null;
    new.resolved_by := null;
    return new;
  end if;
  if row(new.trip_id, new.user_id, new.lat, new.lng, new.message, new.is_test, new.created_at)
     is distinct from row(old.trip_id, old.user_id, old.lat, old.lng, old.message, old.is_test, old.created_at) then
    raise exception 'An SOS alert can only be resolved, not edited' using errcode = 'P0001';
  end if;
  if new.resolved_at is not null and old.resolved_at is null then
    new.resolved_by := auth.uid();
  end if;
  return new;
end;
$$;

create trigger protect_sos_alert
  before insert or update on public.sos_alerts
  for each row execute function private.protect_sos_alert();

create or replace function private.set_trip_from_sos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select trip_id into new.trip_id from public.sos_alerts where id = new.alert_id;
  if not private.is_privileged() then
    new.pushed_at := case when tg_op = 'UPDATE' then old.pushed_at end;
    new.push_error := case when tg_op = 'UPDATE' then old.push_error end;
  end if;
  return new;
end;
$$;

create trigger set_trip_from_sos
  before insert or update on public.sos_receipts
  for each row execute function private.set_trip_from_sos();

-- ---------------------------------------------------------------------------
-- Invites
-- ---------------------------------------------------------------------------
-- Public preview for the web join page (works before sign-in).
create or replace function public.preview_invite(p_code text)
returns table (kind text, group_name text, trip_name text, destination_name text,
               start_date date, end_date date, invited_by_name text, member_count int,
               is_valid boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select case when i.trip_id is not null then 'trip' else 'group' end,
         g.name, t.name, t.destination_name, t.start_date, t.end_date,
         p.display_name,
         case when i.trip_id is not null
              then (select count(*)::int from public.trip_members m where m.trip_id = i.trip_id)
              else (select count(*)::int from public.group_members m where m.group_id = i.group_id) end,
         (i.revoked_at is null and i.expires_at > now()
          and (i.max_uses is null or i.use_count < i.max_uses))
  from public.invites i
  left join public.trips t on t.id = i.trip_id
  join public.groups g on g.id = coalesce(i.group_id, t.group_id)
  left join public.profiles p on p.id = i.created_by
  where i.code = upper(trim(p_code));
$$;

-- Join a group or trip with an invite code. Returns the ids to navigate to.
create or replace function public.join_with_invite(p_code text)
returns table (group_id uuid, trip_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_inv public.invites%rowtype;
  v_group uuid;
  v_already boolean;
begin
  if v_uid is null then
    raise exception 'Sign in to join' using errcode = '42501';
  end if;

  select * into v_inv from public.invites where code = upper(trim(p_code)) for update;
  if not found then
    raise exception 'This invite link isn''t valid' using errcode = 'P0001', hint = 'invite_not_found';
  end if;
  if v_inv.revoked_at is not null or v_inv.expires_at <= now()
     or (v_inv.max_uses is not null and v_inv.use_count >= v_inv.max_uses) then
    raise exception 'This invite has expired. Ask for a new link.' using errcode = 'P0001', hint = 'invite_expired';
  end if;

  v_group := coalesce(v_inv.group_id, (select t.group_id from public.trips t where t.id = v_inv.trip_id));

  select exists (select 1 from public.group_members gm where gm.group_id = v_group and gm.user_id = v_uid)
     and (v_inv.trip_id is null
          or exists (select 1 from public.trip_members tm where tm.trip_id = v_inv.trip_id and tm.user_id = v_uid))
    into v_already;

  insert into public.group_members (group_id, user_id, role)
  values (v_group, v_uid, 'member')
  on conflict on constraint group_members_group_id_user_id_key do nothing;

  if v_inv.trip_id is not null then
    insert into public.trip_members (trip_id, user_id, role, invited_by)
    values (v_inv.trip_id, v_uid, 'member', v_inv.created_by)
    on conflict on constraint trip_members_trip_id_user_id_key do nothing;
  end if;

  if not v_already then
    update public.invites set use_count = use_count + 1 where id = v_inv.id;
  end if;

  group_id := v_group;
  trip_id := v_inv.trip_id;
  return next;
end;
$$;

-- Trip stage for display: planning / upcoming / active / completed.
create or replace function public.trip_stage(p_trip uuid)
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(t.stage_override,
    case
      when t.start_date is null then 'planning'
      when (now() at time zone t.timezone)::date < t.start_date then 'upcoming'
      when (now() at time zone t.timezone)::date <= t.end_date then 'active'
      else 'completed'
    end)
  from public.trips t where t.id = p_trip;
$$;

-- ---------------------------------------------------------------------------
-- Notifications (queued; delivered by the send-notifications edge function)
-- ---------------------------------------------------------------------------
create or replace function private.enqueue_notification(
  p_type text, p_trip uuid, p_recipients uuid[], p_title text, p_body text, p_data jsonb default '{}'::jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notification_outbox (type, trip_id, recipient_ids, title, body, data)
  select p_type, p_trip, p_recipients, p_title, p_body,
         p_data || jsonb_build_object('type', p_type, 'trip_id', p_trip)
  where coalesce(array_length(p_recipients, 1), 0) > 0;
$$;

create or replace function private.notify_member_joined()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trip_name text;
begin
  if new.role = 'organizer' then
    return null;  -- the creator
  end if;
  select name into v_trip_name from public.trips where id = new.trip_id;
  perform private.enqueue_notification(
    'member_joined', new.trip_id,
    array(select user_id from public.trip_members where trip_id = new.trip_id and user_id <> new.user_id),
    v_trip_name, new.display_name || ' joined the trip',
    jsonb_build_object('user_id', new.user_id));
  return null;
end;
$$;

create trigger notify_member_joined
  after insert on public.trip_members
  for each row execute function private.notify_member_joined();

create or replace function private.notify_todo_assigned()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assignee_id is not null and new.assignee_id is distinct from auth.uid()
     and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id) then
    perform private.enqueue_notification(
      'todo_assigned', new.trip_id, array[new.assignee_id],
      'New to-do for you', new.title, jsonb_build_object('todo_id', new.id));
  end if;
  return null;
end;
$$;

create trigger notify_todo_assigned
  after insert or update on public.todos
  for each row execute function private.notify_todo_assigned();

-- One notification per expense, sent when its shares are first written.
create or replace function private.notify_expense_added()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exp public.expenses%rowtype;
  v_payer text;
begin
  for v_exp in
    select distinct e.* from public.expenses e
    join new_shares s on s.expense_id = e.id
  loop
    if exists (select 1 from public.notification_outbox
               where type = 'expense_added' and data ->> 'expense_id' = v_exp.id::text) then
      continue;
    end if;
    select display_name into v_payer from public.trip_members
     where trip_id = v_exp.trip_id and user_id = v_exp.paid_by;
    perform private.enqueue_notification(
      'expense_added', v_exp.trip_id,
      array(select s.user_id from public.expense_shares s
            where s.expense_id = v_exp.id and s.user_id <> coalesce(v_exp.created_by, v_exp.paid_by)),
      v_exp.description,
      coalesce(v_payer, 'Someone') || ' paid ₹' || to_char(v_exp.amount_paise / 100.0, 'FM999,99,99,990.00'),
      jsonb_build_object('expense_id', v_exp.id));
  end loop;
  return null;
end;
$$;

create trigger notify_expense_added
  after insert on public.expense_shares
  referencing new table as new_shares
  for each statement execute function private.notify_expense_added();

create or replace function private.notify_settlement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_from text;
  v_to text;
  v_amount text := '₹' || to_char(new.amount_paise / 100.0, 'FM999,99,99,990.00');
begin
  select display_name into v_from from public.trip_members where trip_id = new.trip_id and user_id = new.from_user;
  select display_name into v_to from public.trip_members where trip_id = new.trip_id and user_id = new.to_user;
  if new.status = 'paid' and (tg_op = 'INSERT' or old.status <> 'paid') then
    perform private.enqueue_notification('settlement_paid', new.trip_id, array[new.to_user],
      'Did you receive ' || v_amount || '?', coalesce(v_from, 'Someone') || ' says they paid you. Tap to confirm.',
      jsonb_build_object('settlement_id', new.id));
  elsif new.status = 'confirmed' and (tg_op = 'INSERT' or old.status <> 'confirmed') then
    perform private.enqueue_notification('settlement_confirmed', new.trip_id, array[new.from_user],
      'Payment confirmed', coalesce(v_to, 'They') || ' confirmed your ' || v_amount || ' payment.',
      jsonb_build_object('settlement_id', new.id));
  end if;
  return null;
end;
$$;

create trigger notify_settlement
  after insert or update on public.settlements
  for each row execute function private.notify_settlement();

-- ---------------------------------------------------------------------------
-- Account deletion support (called by the delete-account edge function)
-- ---------------------------------------------------------------------------
create or replace function public.prepare_account_deletion(p_user uuid)
returns table (bucket_id text, object_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  -- Hand each trip this user organizes to its longest-standing other member,
  -- or delete the trip if nobody else is on it.
  for r in select m.trip_id from public.trip_members m where m.user_id = p_user and m.role = 'organizer' loop
    if exists (select 1 from public.trip_members where trip_id = r.trip_id and role = 'organizer' and user_id <> p_user) then
      continue;
    end if;
    update public.trip_members set role = 'organizer'
     where id = (select id from public.trip_members
                 where trip_id = r.trip_id and user_id <> p_user
                 order by joined_at limit 1);
    if not found then
      delete from public.trips where id = r.trip_id;
    end if;
  end loop;

  -- Same for group ownership.
  for r in select gm.group_id from public.group_members gm where gm.user_id = p_user and gm.role = 'owner' loop
    update public.group_members set role = 'owner'
     where id = (select id from public.group_members
                 where group_id = r.group_id and user_id <> p_user
                 order by joined_at limit 1)
       and not exists (select 1 from public.group_members
                       where group_id = r.group_id and role = 'owner' and user_id <> p_user);
    if not exists (select 1 from public.group_members where group_id = r.group_id and user_id <> p_user) then
      delete from public.groups where id = r.group_id;
    end if;
  end loop;

  -- Shared money records stay for the rest of the group; deleting the auth
  -- user sets their references to null ("former member").
  delete from public.trip_members where user_id = p_user;

  -- Return storage objects to delete through the Storage API.
  return query
    select o.bucket_id::text, o.name::text from storage.objects o
    where o.owner = p_user or o.owner_id = p_user::text;
end;
$$;

revoke execute on function public.prepare_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.prepare_account_deletion(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- RPC privileges
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon;
grant execute on function public.save_expense(jsonb, jsonb) to authenticated;
grant execute on function public.trip_balances(uuid) to authenticated;
grant execute on function public.expense_issues(uuid) to authenticated;
grant execute on function public.suggest_settlements(uuid) to authenticated;
grant execute on function public.get_trip_payees(uuid) to authenticated;
grant execute on function public.join_with_invite(text) to authenticated;
grant execute on function public.trip_stage(uuid) to authenticated;
grant execute on function public.preview_invite(text) to anon, authenticated;
grant execute on all functions in schema public to service_role;
