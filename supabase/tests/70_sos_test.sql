\ir _helpers.sql
begin;
\ir _fixture.sql
delete from public.notification_outbox;
-- receipts: everyone but the sender; test alerts only the sender
do $$ begin
  perform tests.assert(public.create_sos_receipts('88888888-0000-4000-8000-000000000001') = 0, 'fixture already has B receipt');
end $$;
insert into public.sos_alerts (id, trip_id, user_id, client_created_at, is_test) values
  ('88888888-0000-4000-8000-0000000000f1', '22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002', now(), true);
do $$ begin
  perform tests.assert(public.create_sos_receipts('88888888-0000-4000-8000-0000000000f1') = 1, 'test alert: one receipt');
  perform tests.assert((select user_id from public.sos_receipts where alert_id = '88888888-0000-4000-8000-0000000000f1') = 'aaaaaaaa-0000-4000-8000-000000000002', 'test receipt is the sender');
end $$;

set local role authenticated;
select tests.login('aaaaaaaa-0000-4000-8000-000000000002'); -- B, recipient of A's alert
do $$ begin
  -- B's device records delivery once and can't change it afterwards
  perform tests.assert(tests.affected($s$update public.sos_receipts set delivered_at = now() where alert_id = '88888888-0000-4000-8000-000000000001' and user_id = auth.uid()$s$) = 1, 'device marks delivered');
  perform tests.throws($s$update public.sos_receipts set delivered_at = now() - interval '1 day' where alert_id = '88888888-0000-4000-8000-000000000001' and user_id = auth.uid()$s$, 'rewrite delivered');
  perform tests.assert(tests.affected($s$update public.sos_receipts set seen_at = now(), responding_at = now() where alert_id = '88888888-0000-4000-8000-000000000001' and user_id = auth.uid()$s$) = 1, 'seen + on my way');
end $$;
select tests.login('aaaaaaaa-0000-4000-8000-000000000001'); -- A resolves
update public.sos_alerts set resolved_at = now() where id = '88888888-0000-4000-8000-000000000001';
reset role;
do $$ begin
  perform tests.assert((select count(*) from public.notification_outbox where type = 'sos_update' and user_id = 'aaaaaaaa-0000-4000-8000-000000000001' and body like '%on the way') = 1, 'sender told someone is coming');
  perform tests.assert((select count(*) from public.notification_outbox where type = 'sos_update' and user_id = 'aaaaaaaa-0000-4000-8000-000000000002' and title = 'SOS resolved') = 1, 'member told resolved');
end $$;
rollback;
