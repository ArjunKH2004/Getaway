\ir _helpers.sql
begin;
\ir _fixture.sql
delete from public.notification_outbox;
set local role authenticated;

-- A adds an expense shared with B: B is notified, A is not
select tests.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.expenses (id, trip_id, description, amount_paise, paid_by, split_type, created_by)
  values ('66666666-0000-4000-8000-0000000000e1', '22222222-0000-4000-8000-000000000001', 'Taxi', 90000,
          'aaaaaaaa-0000-4000-8000-000000000001', 'equal', 'aaaaaaaa-0000-4000-8000-000000000001');
insert into public.expense_shares (id, expense_id, trip_id, user_id, amount_paise) values
  (public.natural_id('share:66666666-0000-4000-8000-0000000000e1:aaaaaaaa-0000-4000-8000-000000000001'), '66666666-0000-4000-8000-0000000000e1', '22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 45000),
  (public.natural_id('share:66666666-0000-4000-8000-0000000000e1:aaaaaaaa-0000-4000-8000-000000000002'), '66666666-0000-4000-8000-0000000000e1', '22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002', 45000);

-- A (owed) reminds B (owes): once per 12 h
do $$ begin
  perform tests.assert(public.remind_payment('22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002'), 'reminder sent');
  perform tests.assert(not public.remind_payment('22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002'), 'reminder rate limited');
end $$;

-- B can't remind A (A doesn't owe anything); outsider can't remind at all
select tests.login('aaaaaaaa-0000-4000-8000-000000000002');
do $$ begin
  perform tests.assert(not public.remind_payment('22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001'), 'creditor reminded');
end $$;
select tests.login('aaaaaaaa-0000-4000-8000-000000000003');
do $$ begin
  perform tests.throws($s$select public.remind_payment('22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002')$s$, 'outsider reminds');
end $$;

-- B marks the seeded settlement paid -> A notified; A confirms -> B notified
select tests.login('aaaaaaaa-0000-4000-8000-000000000002');
update public.settlements set status = 'paid' where id = '77777777-0000-4000-8000-000000000001';
select tests.login('aaaaaaaa-0000-4000-8000-000000000001');
update public.settlements set status = 'confirmed' where id = '77777777-0000-4000-8000-000000000001';

reset role;
do $$ begin
  perform tests.assert((select count(*) from public.notification_outbox where type = 'expense_added' and user_id = 'aaaaaaaa-0000-4000-8000-000000000002') = 1, 'B told about expense');
  perform tests.assert((select count(*) from public.notification_outbox where type = 'expense_added' and user_id = 'aaaaaaaa-0000-4000-8000-000000000001') = 0, 'payer told');
  perform tests.assert((select count(*) from public.notification_outbox where type = 'settle_reminder') = 1, 'one reminder');
  perform tests.assert((select body from public.notification_outbox where type = 'settle_reminder') like '%UPI%' = false, 'A has no UPI id in fixture');
  perform tests.assert((select count(*) from public.notification_outbox where type = 'settlement_paid' and user_id = 'aaaaaaaa-0000-4000-8000-000000000001') = 1, 'receiver asked to confirm');
  perform tests.assert((select count(*) from public.notification_outbox where type = 'settlement_paid' and user_id = 'aaaaaaaa-0000-4000-8000-000000000002') = 1, 'payer told confirmed');
end $$;
rollback;
