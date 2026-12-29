\ir _helpers.sql
begin;
\ir _fixture.sql
delete from public.purchases;
-- server grants a pass
insert into public.purchases (id, trip_id, user_id, product, store, revenuecat_event_id, status)
  values ('99999999-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002', 'trip_pass', 'play_store', 'evt_1', 'active');
do $$ begin
  perform tests.assert(public.recompute_trip_pass('22222222-0000-4000-8000-000000000001'), 'pass on');
  perform tests.assert((select pass_active from public.trips where id = '22222222-0000-4000-8000-000000000001'), 'trip unlocked');
end $$;
-- everyone on the trip sees it; clients can't fake one
set local role authenticated;
select tests.login('aaaaaaaa-0000-4000-8000-000000000001');
do $$ begin
  perform tests.assert((select pass_active from public.trips where id = '22222222-0000-4000-8000-000000000001'), 'organizer sees pass bought by member');
  perform tests.throws($s$select public.recompute_trip_pass('22222222-0000-4000-8000-000000000001')$s$, 'client recompute');
  perform tests.throws($s$select public.set_plus(auth.uid(), true, null)$s$, 'client sets plus');
  perform tests.throws($s$insert into public.purchases (trip_id, product, store, status) values ('22222222-0000-4000-8000-000000000001', 'trip_pass', 'other', 'active')$s$, 'client inserts purchase');
end $$;
reset role;
select set_config('request.jwt.claims', '', true); -- back to a server session
-- refund removes it
update public.purchases set status = 'refunded' where id = '99999999-0000-4000-8000-000000000001';
do $$ begin
  perform tests.assert(not public.recompute_trip_pass('22222222-0000-4000-8000-000000000001'), 'pass off after refund');
  perform tests.assert(not (select pass_active from public.trips where id = '22222222-0000-4000-8000-000000000001'), 'trip locked again');
end $$;
-- plus expiry
select public.set_plus('aaaaaaaa-0000-4000-8000-000000000001', true, now() - interval '1 minute');
do $$ begin
  perform tests.assert(public.expire_plus() = 1, 'expired plus switched off');
end $$;
rollback;
