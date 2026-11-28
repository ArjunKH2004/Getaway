-- Who can see and change what. Uses the seed data:
--   Group "The Usual Suspects": Asha (owner), Ben, Chitra, Dev
--   Goa trip (ended): Asha (organizer), Ben, Chitra, Dev
--   Munnar trip (upcoming): Asha (organizer), Ben, Chitra   — Dev is NOT on it
--   Xena: signed-up user outside the group
begin;
select no_plan();

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function tests.anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
end $$;
create function tests.logout() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;
grant execute on all functions in schema tests to anon, authenticated;

\set asha   '''a0000000-0000-4000-8000-000000000001'''
\set ben    '''b0000000-0000-4000-8000-000000000002'''
\set chitra '''c0000000-0000-4000-8000-000000000003'''
\set dev    '''d0000000-0000-4000-8000-000000000004'''
\set xena   '''e0000000-0000-4000-8000-000000000005'''
\set goa    '''20000000-0000-4000-8000-000000000001'''
\set munnar '''20000000-0000-4000-8000-000000000002'''

insert into auth.users (id, email, raw_user_meta_data)
values (:xena, 'xena@example.com', '{"full_name":"Xena"}');

-- ---------------------------------------------------------------- outsiders
select tests.login(:xena);
select is((select count(*)::int from public.trips), 0, 'outsider sees no trips');
select is((select count(*)::int from public.ideas), 0, 'outsider sees no ideas');
select is((select count(*)::int from public.expenses), 0, 'outsider sees no expenses');
select is((select count(*)::int from public.plan_items), 0, 'outsider sees no plan items');
select is((select count(*)::int from public.trip_members), 0, 'outsider sees no trip members');
select is((select count(*)::int from public.profiles where id <> :xena), 0, 'outsider sees no other profiles');
select is((select count(*)::int from public.get_trip_payees(:munnar)), 0, 'outsider gets no UPI IDs');
select is((select count(*)::int from public.trip_balances(:goa)), 0, 'outsider gets no balances');
select throws_ok(
  format('insert into public.ideas (trip_id, title, created_by) values (%L, %L, %L)', :munnar, 'Sneaky', :xena),
  '42501', null, 'outsider cannot add ideas');
select throws_ok(
  format('insert into public.trip_members (trip_id, user_id) values (%L, %L)', :munnar, :xena),
  '42501', null, 'outsider cannot add themselves to a trip');
select ok(not private.can_use_trip_topic('trip:' || :munnar || ':loc'), 'outsider cannot join the trip location channel');
select tests.logout();

-- ------------------------------------------------- group member, not on trip
select tests.login(:dev);
select is((select count(*)::int from public.trips where id = :munnar), 1, 'group member can see the trip exists');
select is((select count(*)::int from public.ideas where trip_id = :munnar), 0, 'but not its ideas');
select is((select count(*)::int from public.trip_members where trip_id = :munnar), 0, 'or its members');
select is((select count(*)::int from public.todos where trip_id = :munnar), 0, 'or its to-dos');
select tests.logout();

-- ------------------------------------------------------------ trip members
select tests.login(:ben);
select is((select count(*)::int from public.ideas where trip_id = :munnar), 3, 'member sees trip ideas');
select is((select count(*)::int from public.profile_private where id <> :ben), 0, 'member cannot read others'' private profile rows');
select is((select count(*)::int from public.profile_private where id = :ben), 1, 'member can read their own private row');
select is((select count(*)::int from public.get_trip_payees(:munnar) where upi_vpa is not null), 3,
          'member gets UPI IDs of trip members on demand');
select is((select count(*)::int from public.profiles where id = :asha), 1, 'member sees co-member profiles');

with u as (update public.trips set name = 'Ben''s trip' where id = :munnar returning 1)
select is((select count(*)::int from u), 0, 'non-organizer cannot rename the trip');

select throws_ok(
  format('insert into public.trip_members (trip_id, user_id) values (%L, %L)', :munnar, :dev),
  '42501', null, 'non-organizer cannot add members');

select throws_ok('select * from public.notification_outbox', '42501', null, 'notification outbox is server-only');
select throws_ok(
  $$insert into public.travel_times (cache_key, mode, duration_s, distance_m) values ('x', 'driving', 1, 1)$$,
  '42501', null, 'travel-time cache is server-only');
select throws_ok(
  format('insert into public.purchases (trip_id, product, store, event_id, status) values (%L, %L, %L, %L, %L)',
         :munnar, 'trip_pass', 'promo', 'fake', 'active'),
  '42501', null, 'members cannot grant themselves a Trip Pass');
select ok(private.can_use_trip_topic('trip:' || :munnar || ':loc'), 'member can join the trip location channel');
select ok(not private.can_use_trip_topic('trip:not-a-uuid:loc'), 'malformed channel topics are rejected');
select tests.logout();

-- ------------------------------------------------------------- organizer
select tests.login(:asha);
update public.trips set pass_active = true, member_limit = 200, name = 'Munnar in December' where id = :munnar;
select tests.logout();
select is((select pass_active from public.trips where id = :munnar), false, 'organizer cannot switch on a Trip Pass');
select is((select member_limit from public.trips where id = :munnar), 15, 'organizer cannot raise the member limit');
select is((select name from public.trips where id = :munnar), 'Munnar in December', 'organizer can rename the trip');

select tests.login(:asha);
select throws_like(
  format('insert into public.trip_members (trip_id, user_id) values (%L, %L)', :munnar, :xena),
  '%join the group%', 'organizer cannot add someone outside the group');
select lives_ok(
  format('insert into public.trip_members (trip_id, user_id) values (%L, %L)', :munnar, :dev),
  'organizer can add a group member to the trip');
select is((select display_name from public.group_members where user_id = :dev limit 1), 'Dev',
          'group members carry display names for offline use');
select tests.logout();
select tests.login(:dev);
select is((select count(*)::int from public.ideas where trip_id = :munnar), 3, 'once added, the member sees the trip');
select tests.logout();
select tests.login(:asha);
delete from public.trip_members where trip_id = :munnar and user_id = :dev;
select tests.logout();

-- ------------------------------------------------------------- anonymous
select tests.anon();
select is((select trip_name from public.preview_invite('munnar26')), 'Munnar in December',
          'web join page can preview an invite before sign-in');
select throws_ok('select * from public.trips', '42501', null, 'anonymous users cannot read trips');
select throws_ok($$select * from public.join_with_invite('MUNNAR26')$$, '42501', null,
                 'anonymous users cannot join');
select tests.logout();

-- --------------------------------------------------------------- storage
select tests.login(:ben);
select lives_ok(
  format('insert into storage.objects (bucket_id, name, owner) values (%L, %L, %L)',
         'memories', :munnar || '/' || :ben || '/sunrise.jpg', :ben),
  'member uploads a memory to their own folder');
select throws_ok(
  format('insert into storage.objects (bucket_id, name) values (%L, %L)',
         'memories', :munnar || '/' || :asha || '/fake.jpg'),
  '42501', null, 'member cannot upload into someone else''s folder');
select tests.logout();

select tests.login(:chitra);
select is((select count(*)::int from storage.objects where bucket_id = 'memories'), 1, 'trip members can see trip photos');
select tests.logout();

select tests.login(:dev);
select is((select count(*)::int from storage.objects where bucket_id = 'memories'), 0, 'non-members cannot see trip photos');
select throws_ok(
  format('insert into storage.objects (bucket_id, name) values (%L, %L)',
         'memories', :munnar || '/' || :dev || '/x.jpg'),
  '42501', null, 'non-members cannot upload trip photos');
select tests.logout();

-- -------------------------------------------------------------- realtime
select tests.login(:xena);
select set_config('realtime.topic', 'trip:' || :munnar || ':loc', true);
select throws_ok(
  $$insert into realtime.messages (topic, extension, payload) values (realtime.topic(), 'broadcast', '{}')$$,
  '42501', null, 'outsider cannot broadcast on a trip channel');
select tests.logout();

select tests.login(:ben);
select set_config('realtime.topic', 'trip:' || :munnar || ':loc', true);
select lives_ok(
  $$insert into realtime.messages (topic, extension, payload) values (realtime.topic(), 'broadcast', '{"lat":10.1}')$$,
  'member can broadcast on their trip channel');
select tests.logout();

select * from finish();
rollback;
