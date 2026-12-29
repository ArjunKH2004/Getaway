\ir _helpers.sql
begin;
\ir _fixture.sql
-- A organizes trip T (B is a member) and group G. A also has a solo trip.
insert into public.trips (id, group_id, name, created_by) values ('22222222-0000-4000-8000-0000000000aa', '11111111-0000-4000-8000-000000000001', 'Solo', 'aaaaaaaa-0000-4000-8000-000000000001');
insert into public.trip_members (trip_id, user_id, role) values ('22222222-0000-4000-8000-0000000000aa', 'aaaaaaaa-0000-4000-8000-000000000001', 'organizer');
do $$ declare r jsonb; begin
  r := public.prepare_account_deletion('aaaaaaaa-0000-4000-8000-000000000001');
  perform tests.assert((r->>'trips_handed_over')::int = 1 and (r->>'trips_deleted')::int = 1, 'handed over 1, deleted 1');
end $$;
delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000001';
do $$ begin
  perform tests.assert(exists (select 1 from public.trips where id = '22222222-0000-4000-8000-000000000001'), 'shared trip survives');
  perform tests.assert((select role from public.trip_members where trip_id = '22222222-0000-4000-8000-000000000001' and user_id = 'aaaaaaaa-0000-4000-8000-000000000002') = 'organizer', 'B is organizer now');
  perform tests.assert(not exists (select 1 from public.trips where id = '22222222-0000-4000-8000-0000000000aa'), 'solo trip deleted');
  perform tests.assert(exists (select 1 from public.groups where id = '11111111-0000-4000-8000-000000000001'), 'group survives');
  perform tests.assert(not exists (select 1 from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001'), 'profile gone');
  perform tests.assert(not exists (select 1 from public.last_locations where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 'locations gone');
  perform tests.assert(not exists (select 1 from public.memories where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 'memories gone');
  perform tests.assert(not exists (select 1 from public.consents where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 'consents gone');
end $$;
rollback;
