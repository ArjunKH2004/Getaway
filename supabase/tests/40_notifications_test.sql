-- Notification triggers queue the right people and never the actor.
\ir _helpers.sql
begin;
\ir _fixture.sql
delete from public.notification_outbox;
set local role authenticated;

select tests.login('aaaaaaaa-0000-4000-8000-000000000002'); -- B adds ideas and a plan item
insert into public.ideas (trip_id, title, created_by) values
  ('22222222-0000-4000-8000-000000000001', 'Idea 1', auth.uid()),
  ('22222222-0000-4000-8000-000000000001', 'Idea 2', auth.uid());
insert into public.plan_items (trip_id, sort_key, title, created_by)
  values ('22222222-0000-4000-8000-000000000001', 'b0', 'Lunch', auth.uid());
insert into public.todos (trip_id, title, sort_key, created_by, assignee_id)
  values ('22222222-0000-4000-8000-000000000001', 'Book cab', 'b0', auth.uid(), 'aaaaaaaa-0000-4000-8000-000000000001');
-- clients can't read the outbox
do $$ begin perform tests.throws('select 1 from public.notification_outbox', 'client reads outbox'); end $$;

reset role;
do $$ begin
  perform tests.assert((select count(*) from public.notification_outbox where user_id = 'aaaaaaaa-0000-4000-8000-000000000002') = 0, 'actor notified');
  perform tests.assert((select count(*) from public.notification_outbox where type = 'idea_added') = 1, 'idea notifications collapsed');
  perform tests.assert((select body from public.notification_outbox where type = 'idea_added') like 'Priya added an idea%', 'idea body');
  perform tests.assert((select count(*) from public.notification_outbox where type = 'plan_changed') = 1, 'plan changed once');
  perform tests.assert((select count(*) from public.notification_outbox where type = 'todo_assigned' and user_id = 'aaaaaaaa-0000-4000-8000-000000000001') = 1, 'assignee notified');
  perform tests.assert((select count(*) from public.notification_outbox where user_id = 'aaaaaaaa-0000-4000-8000-000000000003') = 0, 'outsider notified');
end $$;

-- Vote reminders go only to members who haven't voted
update public.ideas set vote_deadline = now() + interval '1 hour' where id = '33333333-0000-4000-8000-000000000001';
do $$ begin
  perform tests.assert(public.queue_vote_reminders() = 1, 'one reminder (A voted, B did not)');
  perform tests.assert(public.queue_vote_reminders() = 0, 'reminded once');
end $$;
rollback;
