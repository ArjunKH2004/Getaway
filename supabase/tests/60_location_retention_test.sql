-- Positions and shares are purged 24 h after the trip ends, not before.
\ir _helpers.sql
begin;
\ir _fixture.sql
-- an ended trip (ended 2 days ago) with a stale position
insert into public.trips (id, group_id, name, start_date, end_date, dates_fixed, created_by) values
  ('22222222-0000-4000-8000-0000000000e2', '11111111-0000-4000-8000-000000000001', 'Old trip', current_date - 6, current_date - 2, true, 'aaaaaaaa-0000-4000-8000-000000000001');
insert into public.trip_members (trip_id, user_id, role) values ('22222222-0000-4000-8000-0000000000e2', 'aaaaaaaa-0000-4000-8000-000000000001', 'organizer');
insert into public.location_shares (trip_id, user_id, started_at, ends_at) values ('22222222-0000-4000-8000-0000000000e2', 'aaaaaaaa-0000-4000-8000-000000000001', now() - interval '5 days', now() - interval '3 days');
insert into public.last_locations (id, trip_id, user_id, lat, lng) values (gen_random_uuid(), '22222222-0000-4000-8000-0000000000e2', 'aaaaaaaa-0000-4000-8000-000000000001', 1, 1);
do $$ begin
  perform tests.assert(public.purge_expired_locations() = 2, 'old trip purged');
  -- the active trip's position (from the fixture) is kept
  perform tests.assert((select count(*) from public.last_locations where trip_id = '22222222-0000-4000-8000-000000000001') = 1, 'active kept');
end $$;
-- withdrawing consent stops everything for that user
set local role authenticated;
select tests.login('aaaaaaaa-0000-4000-8000-000000000001');
select public.stop_all_location_sharing();
reset role;
do $$ begin
  perform tests.assert((select count(*) from public.last_locations where user_id = 'aaaaaaaa-0000-4000-8000-000000000001') = 0, 'positions deleted');
  perform tests.assert((select count(*) from public.location_shares where user_id = 'aaaaaaaa-0000-4000-8000-000000000001' and stopped_at is null) = 0, 'shares stopped');
end $$;
rollback;
