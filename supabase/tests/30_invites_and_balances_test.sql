\ir _helpers.sql
begin;
\ir _fixture.sql
set local role authenticated;

-- C joins the trip with a trip invite: becomes a trip guest, not a group member.
select tests.login('aaaaaaaa-0000-4000-8000-000000000003');
do $$ begin
  perform tests.assert((select trip_id from public.accept_invite('GOATRIP1')) = '22222222-0000-4000-8000-000000000001', 'accept trip invite');
  perform tests.assert(public.is_trip_member('22222222-0000-4000-8000-000000000001'), 'now trip member');
  perform tests.assert(not public.is_group_member('11111111-0000-4000-8000-000000000001'), 'guest not in group');
  perform tests.assert(tests.count('select 1 from public.groups') = 1, 'guest sees group name');
  perform tests.assert(tests.count('select 1 from public.ideas') = 1, 'guest sees ideas');
  -- idempotent
  perform public.accept_invite('GOATRIP1');
  perform tests.assert((select count(*) from public.trip_members where user_id = auth.uid()) = 1, 'joined once');
  perform tests.throws($s$select * from public.accept_invite('NOPE0000')$s$, 'bad code');
end $$;

-- Under-18 (not confirmed) cannot join.
select tests.login('aaaaaaaa-0000-4000-8000-000000000005');
do $$ begin
  perform tests.throws($s$select * from public.accept_invite('GROUP001')$s$, 'minor joins');
end $$;

-- Balances: A paid 1000 split equally with B; B paid back 500 (status initiated -> not counted yet).
select tests.login('aaaaaaaa-0000-4000-8000-000000000001');
do $$
declare trip uuid := '22222222-0000-4000-8000-000000000001';
begin
  perform tests.assert((select net_paise from public.trip_balances(trip) where user_id = 'aaaaaaaa-0000-4000-8000-000000000001') = 50000, 'A owed 500');
  perform tests.assert((select net_paise from public.trip_balances(trip) where user_id = 'aaaaaaaa-0000-4000-8000-000000000002') = -50000, 'B owes 500');
  -- An expense whose shares don't add up is excluded and reported
  insert into public.expenses (id, trip_id, description, amount_paise, paid_by, split_type, created_by)
    values ('66666666-0000-4000-8000-000000000002', trip, 'Taxi', 1000, auth.uid(), 'equal', auth.uid());
  insert into public.expense_shares (id, expense_id, trip_id, user_id, amount_paise)
    values (gen_random_uuid(), '66666666-0000-4000-8000-000000000002', trip, auth.uid(), 400);
  perform tests.assert((select count(*) from public.trip_expense_problems(trip)) = 1, 'problem reported');
  perform tests.assert((select net_paise from public.trip_balances(trip) where user_id = auth.uid()) = 50000, 'bad expense excluded');
end $$;

select tests.login('aaaaaaaa-0000-4000-8000-000000000002');
update public.settlements set status = 'paid' where id = '77777777-0000-4000-8000-000000000001';
do $$ begin
  perform tests.assert((select net_paise from public.trip_balances('22222222-0000-4000-8000-000000000001') where user_id = auth.uid()) = 0, 'B settled');
end $$;

-- Group creation bootstrap: a new group's creator can add themselves as organizer exactly once.
select tests.login('aaaaaaaa-0000-4000-8000-000000000003');
do $$
declare g uuid := gen_random_uuid();
begin
  insert into public.groups (id, name, created_by) values (g, 'Weekend Crew', auth.uid());
  insert into public.group_members (group_id, user_id, role) values (g, auth.uid(), 'organizer');
  perform tests.assert(public.is_group_organizer(g), 'creator is organizer');
  insert into public.trips (id, group_id, name, created_by) values ('22222222-0000-4000-8000-0000000000aa', g, 'Munnar Getaway', auth.uid());
  insert into public.trip_members (trip_id, user_id, role) values ('22222222-0000-4000-8000-0000000000aa', auth.uid(), 'organizer');
  perform tests.assert(public.is_trip_organizer('22222222-0000-4000-8000-0000000000aa'), 'trip creator is organizer');
end $$;
-- Someone else can't claim organizer on C's group even if they somehow know the id
select tests.login('aaaaaaaa-0000-4000-8000-000000000002');
do $$ begin
  perform tests.throws($s$insert into public.trip_members (trip_id, user_id, role) values ('22222222-0000-4000-8000-0000000000aa', auth.uid(), 'organizer')$s$, 'claim organizer');
end $$;
rollback;
