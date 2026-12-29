-- A non-member must not be able to select, insert, update or delete ANY trip data.
\ir _helpers.sql
begin;
\ir _fixture.sql

set local role authenticated;
select tests.login('aaaaaaaa-0000-4000-8000-000000000003');  -- C, outsider

do $$
declare
  t text;
  trip uuid := '22222222-0000-4000-8000-000000000001';
  trip_tables text[] := array['trip_members','invites','ideas','votes','plan_items','todos','expenses',
    'expense_shares','settlements','location_shares','last_locations','sos_alerts','sos_receipts','memories','purchases'];
begin
  -- SELECT: nothing visible
  perform tests.assert(tests.count(format('select 1 from public.trips where id = %L', trip)) = 0, 'outsider sees trip');
  perform tests.assert(tests.count('select 1 from public.groups') = 0, 'outsider sees group');
  perform tests.assert(tests.count('select 1 from public.group_members') = 0, 'outsider sees group members');
  foreach t in array trip_tables loop
    perform tests.assert(tests.count(format('select 1 from public.%I where trip_id = %L', t, trip)) = 0,
      format('outsider can read %s', t));
  end loop;
  -- Profiles and contacts of other people are hidden
  perform tests.assert(tests.count('select 1 from public.profiles where id <> auth.uid()') = 0, 'outsider sees profiles');
  perform tests.assert(tests.count('select 1 from public.profile_contacts where id <> auth.uid()') = 0, 'outsider sees UPI IDs');
  perform tests.assert(tests.count('select 1 from public.user_settings where id <> auth.uid()') = 0, 'outsider sees settings');
  perform tests.assert(tests.count('select 1 from public.consents where user_id <> auth.uid()') = 0, 'outsider sees consents');

  -- UPDATE / DELETE: zero rows affected
  perform tests.assert(tests.affected(format('update public.trips set name = %L where id = %L', 'hacked', trip)) = 0, 'outsider updated trip');
  perform tests.assert(tests.affected(format('delete from public.trips where id = %L', trip)) = 0, 'outsider deleted trip');
  perform tests.assert(tests.affected('update public.groups set name = ''x''') = 0, 'outsider updated group');
  foreach t in array array['ideas','votes','plan_items','todos','expenses','expense_shares','settlements',
                           'location_shares','last_locations','sos_alerts','sos_receipts','memories','trip_members','invites'] loop
    perform tests.assert(tests.affected(format('update public.%I set trip_id = trip_id where trip_id = %L', t, trip)) = 0,
      format('outsider updated %s', t));
    perform tests.assert(tests.affected(format('delete from public.%I where trip_id = %L', t, trip)) = 0,
      format('outsider deleted %s', t));
  end loop;

  -- INSERT: rejected
  perform tests.throws(format($s$insert into public.trip_members (trip_id, user_id) values (%L, auth.uid())$s$, trip), 'join trip directly');
  perform tests.throws($s$insert into public.group_members (group_id, user_id, role) values ('11111111-0000-4000-8000-000000000001', auth.uid(), 'organizer')$s$, 'join group directly');
  perform tests.throws(format($s$insert into public.trips (group_id, name, created_by) values ('11111111-0000-4000-8000-000000000001', 'x', auth.uid())$s$), 'create trip in foreign group');
  perform tests.throws(format($s$insert into public.ideas (trip_id, title, created_by) values (%L, 'x', auth.uid())$s$, trip), 'insert idea');
  perform tests.throws(format($s$insert into public.votes (id, idea_id, trip_id, user_id, value) values (gen_random_uuid(), '33333333-0000-4000-8000-000000000001', %L, auth.uid(), 1)$s$, trip), 'insert vote');
  perform tests.throws(format($s$insert into public.plan_items (trip_id, sort_key, title, created_by) values (%L, 'a1', 'x', auth.uid())$s$, trip), 'insert plan item');
  perform tests.throws(format($s$insert into public.todos (trip_id, sort_key, title, created_by) values (%L, 'a1', 'x', auth.uid())$s$, trip), 'insert todo');
  perform tests.throws(format($s$insert into public.expenses (trip_id, description, amount_paise, paid_by, split_type, created_by) values (%L, 'x', 100, auth.uid(), 'equal', auth.uid())$s$, trip), 'insert expense');
  perform tests.throws(format($s$insert into public.expense_shares (id, expense_id, trip_id, user_id, amount_paise) values (gen_random_uuid(), '66666666-0000-4000-8000-000000000001', %L, auth.uid(), 1)$s$, trip), 'insert share');
  perform tests.throws(format($s$insert into public.settlements (trip_id, from_user, to_user, amount_paise, created_by) values (%L, auth.uid(), 'aaaaaaaa-0000-4000-8000-000000000001', 100, auth.uid())$s$, trip), 'insert settlement');
  perform tests.throws(format($s$insert into public.location_shares (trip_id, user_id, ends_at) values (%L, auth.uid(), now() + interval '1 hour')$s$, trip), 'insert location share');
  perform tests.throws(format($s$insert into public.last_locations (id, trip_id, user_id, lat, lng) values (gen_random_uuid(), %L, auth.uid(), 1, 1)$s$, trip), 'insert location');
  perform tests.throws(format($s$insert into public.sos_alerts (trip_id, user_id, client_created_at) values (%L, auth.uid(), now())$s$, trip), 'insert sos');
  perform tests.throws(format($s$insert into public.memories (trip_id, user_id) values (%L, auth.uid())$s$, trip), 'insert memory');
  perform tests.throws(format($s$insert into public.invites (code, trip_id, created_by) values ('HACK1234', %L, auth.uid())$s$, trip), 'insert invite');
  perform tests.throws(format($s$insert into public.purchases (trip_id, product, store, status) values (%L, 'trip_pass', 'other', 'active')$s$, trip), 'insert purchase');

  -- RPCs
  perform tests.assert((select count(*) from public.trip_balances(trip)) = 0, 'outsider reads balances');
end $$;

-- Anonymous: no table access at all, only the invite preview.
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$ begin
  perform tests.throws('select 1 from public.trips', 'anon reads trips');
  perform tests.throws('select 1 from public.profiles', 'anon reads profiles');
  perform tests.assert((select trip_name from public.invite_preview('GOATRIP1')) = 'Goa Getaway', 'anon invite preview');
  perform tests.assert((select organizer_name from public.invite_preview('GOATRIP1')) = 'Arjun', 'preview organizer');
  perform tests.assert((select count(*) from public.invite_preview('NOPE0000')) = 0, 'unknown code');
  perform tests.throws($s$select * from public.accept_invite('GOATRIP1')$s$, 'anon accepts invite');
end $$;
rollback;
