-- Business rules: joining, voting, money, location, SOS, organizers, deletion.
begin;
select no_plan();

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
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
\set group  '''10000000-0000-4000-8000-000000000001'''
\set goa    '''20000000-0000-4000-8000-000000000001'''
\set munnar '''20000000-0000-4000-8000-000000000002'''
\set eravikulam '''30000000-0000-4000-8000-000000000002'''

insert into auth.users (id, email, raw_user_meta_data)
values (:xena, 'xena@example.com', '{"full_name":"Xena"}');

-- ------------------------------------------------------------- creating
select tests.login(:ben);
insert into public.trips (id, group_id, name, pass_active, created_by)
values ('20000000-0000-4000-8000-0000000000aa', :group, 'Hampi Getaway', true, :ben);
select tests.logout();
select is((select role from public.trip_members where trip_id = '20000000-0000-4000-8000-0000000000aa' and user_id = :ben),
          'organizer', 'trip creator becomes organizer');
select is((select pass_active from public.trips where id = '20000000-0000-4000-8000-0000000000aa'), false,
          'a new trip cannot start with a Trip Pass');
select is((select display_name from public.trip_members where trip_id = '20000000-0000-4000-8000-0000000000aa'),
          'Ben', 'member names are copied for offline display');

-- ---------------------------------------------------------------- voting
select tests.login(:ben);
insert into public.votes (idea_id, trip_id, value) values (:eravikulam, :goa, 1);  -- wrong trip_id on purpose
select tests.logout();
select is((select trip_id from public.votes where idea_id = :eravikulam and user_id = :ben), :munnar::uuid,
          'vote trip_id is taken from the idea, not the client');
select is((select status from public.ideas where id = :eravikulam), 'agreed',
          'idea is agreed once a majority votes yes (2 of 3)');

select tests.login(:chitra);
delete from public.votes where idea_id = :eravikulam and user_id = :chitra;
select tests.logout();
select is((select status from public.ideas where id = :eravikulam), 'open', 'idea reopens when it loses its majority');

select tests.login(:chitra);
update public.ideas set status = 'agreed' where id = :eravikulam;  -- Chitra created it but isn't organizer
select tests.logout();
select is((select status from public.ideas where id = :eravikulam), 'open', 'only organizers can mark ideas agreed');

select tests.login(:asha);
update public.ideas set status = 'agreed' where id = :eravikulam;
select tests.logout();
select is((select status from public.ideas where id = :eravikulam), 'agreed', 'organizer can approve an idea');

-- --------------------------------------------------------------- joining
select tests.login(:asha);
update public.trips set name = 'Munnar Getaway' where id = :munnar;
select tests.logout();
update public.trips set member_limit = 3 where id = :munnar;  -- Asha, Ben, Chitra = full
select tests.login(:xena);
select throws_like($$select * from public.join_with_invite('MUNNAR26')$$, '%trip is full%', 'full trips refuse new members');
select tests.logout();
update public.trips set member_limit = 15 where id = :munnar;

select tests.login(:xena);
select is((select trip_id from public.join_with_invite(' munnar26 ')), :munnar::uuid, 'invite codes are case-insensitive');
select is((select count(*)::int from public.ideas where trip_id = :munnar), 3, 'after joining, the trip''s ideas are visible');
select lives_ok($$select * from public.join_with_invite('MUNNAR26')$$, 'joining twice is harmless');
select tests.logout();
select is((select use_count from public.invites where code = 'MUNNAR26'), 1, 'repeat joins don''t use up the invite');
select is((select count(*)::int from public.group_members where group_id = :group and user_id = :xena), 1,
          'joining a trip also joins its group');

update public.invites set expires_at = now() - interval '1 minute' where code = 'MUNNAR26';
select tests.login(:dev);
select throws_like($$select * from public.join_with_invite('MUNNAR26')$$, '%expired%', 'expired invites are refused');
select throws_like($$select * from public.join_with_invite('NOPE1234')$$, '%isn''t valid%', 'unknown invites are refused');
select tests.logout();

-- ----------------------------------------------------------------- money
select tests.login(:ben);
select throws_ok(
  format($$select public.save_expense(
    jsonb_build_object('trip_id', %L, 'description', 'Jeep', 'amount_paise', 300000, 'paid_by', %L),
    jsonb_build_array(jsonb_build_object('user_id', %L, 'amount_paise', 100000),
                      jsonb_build_object('user_id', %L, 'amount_paise', 100000)))$$, :munnar, :ben, :ben, :asha),
  '22023', null, 'expense shares must add up to the total');
select throws_like(
  format($$select public.save_expense(
    jsonb_build_object('trip_id', %L, 'description', 'Jeep', 'amount_paise', 300000, 'paid_by', %L),
    jsonb_build_array(jsonb_build_object('user_id', %L, 'amount_paise', 150000),
                      jsonb_build_object('user_id', %L, 'amount_paise', 150000)))$$, :munnar, :ben, :ben, :dev),
  '%not on this trip%', 'expense participants must be on the trip');
select lives_ok(
  format($$select public.save_expense(
    jsonb_build_object('id', '40000000-0000-4000-8000-0000000000aa', 'trip_id', %L, 'description', 'Jeep',
                       'amount_paise', 300001, 'paid_by', %L),
    jsonb_build_array(jsonb_build_object('user_id', %L, 'amount_paise', 100001),
                      jsonb_build_object('user_id', %L, 'amount_paise', 100000),
                      jsonb_build_object('user_id', %L, 'amount_paise', 100000)))$$, :munnar, :ben, :ben, :asha, :chitra),
  'a valid expense saves with its shares');
select is((select net_paise from public.trip_balances(:munnar) where user_id = :ben), 200000::bigint,
          'payer is owed what others owe (paise-exact)');
select is((select sum(net_paise) from public.trip_balances(:munnar))::bigint, 0::bigint, 'balances always sum to zero');
select is((select count(*)::int from public.suggest_settlements(:munnar)), 2, 'two payments settle the trip');

-- Settlement state machine
insert into public.settlements (id, trip_id, from_user, to_user, amount_paise)
values ('50000000-0000-4000-8000-0000000000aa', :munnar, :asha, :ben, 100000);
select tests.logout();

select tests.login(:asha);
select throws_like(
  $$update public.settlements set status = 'confirmed' where id = '50000000-0000-4000-8000-0000000000aa'$$,
  '%Only the person who received%', 'the payer cannot confirm their own payment');
update public.settlements set status = 'paid' where id = '50000000-0000-4000-8000-0000000000aa';
select throws_like(
  $$update public.settlements set amount_paise = 1 where id = '50000000-0000-4000-8000-0000000000aa'$$,
  '%can''t be changed%', 'settlement amounts are fixed');
select tests.logout();

select tests.login(:ben);
update public.settlements set status = 'confirmed' where id = '50000000-0000-4000-8000-0000000000aa';
select is((select status from public.settlements where id = '50000000-0000-4000-8000-0000000000aa'), 'confirmed',
          'the receiver confirms');
select is((select net_paise from public.trip_balances(:munnar) where user_id = :ben), 100000::bigint,
          'confirmed payments reduce the balance');
select throws_like(
  $$update public.settlements set status = 'cancelled' where id = '50000000-0000-4000-8000-0000000000aa'$$,
  '%already confirmed%', 'confirmed settlements are final');
select tests.logout();

-- -------------------------------------------------------------- location
select tests.login(:ben);
select throws_ok(
  format($$insert into public.last_locations (trip_id, lat, lng, recorded_at) values (%L, 10.08, 77.06, now())$$, :munnar),
  '42501', null, 'no location writes without an active share');
insert into public.location_shares (id, trip_id, ends_at)
values ('60000000-0000-4000-8000-0000000000aa', :munnar, now() + interval '90 days');
select tests.logout();
select is((select ends_at from public.location_shares where id = '60000000-0000-4000-8000-0000000000aa'),
          '2026-12-22 00:00:00+05:30'::timestamptz, 'sharing is capped at the end of the trip (IST)');

select tests.login(:ben);
select lives_ok(
  format($$insert into public.last_locations (trip_id, lat, lng, battery_pct, recorded_at) values (%L, 10.08, 77.06, 64, now())$$, :munnar),
  'location writes work while sharing');
select throws_like(
  format($$insert into public.location_shares (trip_id, ends_at) values (%L, now() + interval '1 hour')$$, :goa),
  '%already ended%', 'cannot start sharing on a finished trip');
select tests.logout();

select tests.login(:chitra);
select is((select battery_pct::int from public.last_locations where user_id = :ben), 64, 'trip members see the latest position');
select tests.logout();
select tests.login(:dev);
select is((select count(*)::int from public.last_locations), 0, 'others do not');
select tests.logout();

select tests.login(:ben);
update public.location_shares set stopped_at = now() where id = '60000000-0000-4000-8000-0000000000aa';
select tests.logout();
select is((select count(*)::int from public.last_locations where user_id = :ben), 0,
          'stopping a share deletes the last position');

insert into public.last_locations (trip_id, user_id, lat, lng, recorded_at) values (:goa, :dev, 15.3, 74.1, now());
select private.cleanup_location_data();
select is((select count(*)::int from public.last_locations where trip_id = :goa), 0,
          'cleanup removes locations 24 h after a trip ends');

-- ------------------------------------------------------------------- SOS
select tests.login(:ben);
insert into public.sos_alerts (id, trip_id, lat, lng, battery_pct, message)
values ('70000000-0000-4000-8000-0000000000aa', :munnar, 10.07, 77.22, 12, 'I''m lost');
select throws_like(
  $$update public.sos_alerts set message = 'edited' where id = '70000000-0000-4000-8000-0000000000aa'$$,
  '%only be resolved%', 'SOS alerts cannot be edited');
select tests.logout();

insert into public.sos_receipts (alert_id, trip_id, user_id) values ('70000000-0000-4000-8000-0000000000aa', :munnar, :chitra);
select tests.login(:chitra);
update public.sos_receipts set pushed_at = now(), seen_at = now() where user_id = :chitra;
select tests.logout();
select is((select pushed_at is null and seen_at is not null from public.sos_receipts where user_id = :chitra), true,
          'recipients record seen, but only the server records pushes');

select tests.login(:asha);
update public.sos_alerts set resolved_at = now() where id = '70000000-0000-4000-8000-0000000000aa';
select tests.logout();
select is((select resolved_by from public.sos_alerts where id = '70000000-0000-4000-8000-0000000000aa'), :asha::uuid,
          'organizer can resolve an SOS and is recorded');

-- --------------------------------------------------------- notifications
select is((select count(*)::int from public.notification_outbox where type = 'member_joined'), 1,
          'joining queues a notification for the others');
select is((select count(*)::int from public.notification_outbox where type = 'settlement_paid'), 1,
          'marking paid asks the receiver to confirm');
select is((select count(*)::int from public.claim_notifications(100)), 4, 'the sender claims queued notifications');
select is((select count(*)::int from public.claim_notifications(100)), 4, 'unsent ones can be claimed again for retry');
select is((select max(attempts) from public.notification_outbox), 2, 'each claim counts as an attempt');

-- ------------------------------------------------------------ organizers
select tests.login(:asha);
select throws_like(format('delete from public.trip_members where trip_id = %L and user_id = %L', :munnar, :asha),
                   '%at least one organizer%', 'the last organizer cannot leave');
select tests.logout();

-- ------------------------------------------------------ account deletion
select lives_ok(format('select * from public.prepare_account_deletion(%L)', :asha), 'prepare deletion');
select lives_ok(format('delete from auth.users where id = %L', :asha), 'delete the auth user');
select is((select count(*)::int from public.trip_members where trip_id = :munnar and role = 'organizer'), 1,
          'organizer role passes to another member');
select is((select count(*)::int from public.expenses where trip_id = :goa and paid_by is null), 1,
          'shared expenses stay, shown as a former member');
select tests.login(:ben);
select is((select sum(net_paise) from public.trip_balances(:goa))::bigint, 0::bigint,
          'balances still add up after a member leaves for good');
select is((select count(*)::int from public.trip_balances(:goa) where user_id is null), 1,
          'the former member appears as one anonymous balance');
select tests.logout();

select * from finish();
rollback;
