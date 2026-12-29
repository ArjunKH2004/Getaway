-- Members can collaborate; column guards and server-only fields hold.
\ir _helpers.sql
begin;
\ir _fixture.sql
set local role authenticated;

-- B, plain trip member
select tests.login('aaaaaaaa-0000-4000-8000-000000000002');
do $$
declare trip uuid := '22222222-0000-4000-8000-000000000001';
begin
  perform tests.assert(tests.count(format('select 1 from public.trips where id = %L', trip)) = 1, 'member sees trip');
  perform tests.assert(tests.count(format('select 1 from public.expenses where trip_id = %L', trip)) = 1, 'member sees expenses');
  perform tests.assert(tests.count('select 1 from public.profile_contacts where upi_vpa is not null') = 1, 'member sees co-member UPI');
  -- Members add their own things
  insert into public.ideas (trip_id, title, created_by) values (trip, 'Fort Aguada', auth.uid());
  insert into public.votes (id, idea_id, trip_id, user_id, value) values (gen_random_uuid(), '33333333-0000-4000-8000-000000000001', trip, auth.uid(), 1);
  perform tests.throws(format($s$insert into public.votes (id, idea_id, trip_id, user_id, value) values (gen_random_uuid(), '33333333-0000-4000-8000-000000000001', %L, 'aaaaaaaa-0000-4000-8000-000000000001', -1)$s$, trip), 'vote as someone else');
  -- Denormalised trip id must match
  perform tests.throws($s$insert into public.votes (id, idea_id, trip_id, user_id, value) values (gen_random_uuid(), '33333333-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000009', auth.uid(), 1)$s$, 'mismatched trip id');
  -- Reorder A's plan item: allowed. Edit its title: not allowed.
  perform tests.assert(tests.affected($s$update public.plan_items set sort_key = 'a5', day = null where id = '44444444-0000-4000-8000-000000000001'$s$) = 1, 'member reorders');
  perform tests.throws($s$update public.plan_items set title = 'Mine now' where id = '44444444-0000-4000-8000-000000000001'$s$, 'member edits others plan item');
  perform tests.assert(tests.affected($s$delete from public.plan_items where id = '44444444-0000-4000-8000-000000000001'$s$) = 0, 'member deletes others plan item');
  -- Tick A's to-do: allowed; rename: not allowed
  perform tests.assert(tests.affected($s$update public.todos set done = true, done_by = auth.uid() where id = '55555555-0000-4000-8000-000000000001'$s$) = 1, 'member ticks todo');
  perform tests.throws($s$update public.todos set title = 'x' where id = '55555555-0000-4000-8000-000000000001'$s$, 'member renames todo');
  -- Approving ideas is organizer-only
  perform tests.assert(tests.affected($s$update public.ideas set status = 'agreed' where id = '33333333-0000-4000-8000-000000000001'$s$) = 0, 'member approves others idea');
  -- even on their own idea, a member can't approve it
  perform tests.throws($s$update public.ideas set status = 'agreed' where title = 'Fort Aguada'$s$, 'member approves own idea');
  -- Trip is organizer-only; pass_active can't be set by anyone but the server
  perform tests.assert(tests.affected(format('update public.trips set name = %L where id = %L', 'x', trip)) = 0, 'member renames trip');
  -- Expense of A can't be edited by B
  perform tests.assert(tests.affected($s$update public.expenses set amount_paise = 1 where id = '66666666-0000-4000-8000-000000000001'$s$) = 0, 'member edits others expense');
  -- Settlement: payer (B) marks paid; payer can't confirm
  perform tests.assert(tests.affected($s$update public.settlements set status = 'paid' where id = '77777777-0000-4000-8000-000000000001'$s$) = 1, 'payer marks paid');
  perform tests.throws($s$update public.settlements set status = 'confirmed' where id = '77777777-0000-4000-8000-000000000001'$s$, 'payer confirms');
  perform tests.throws($s$update public.settlements set amount_paise = 1 where id = '77777777-0000-4000-8000-000000000001'$s$, 'change settlement amount');
  -- Location: B has no active share, so can't write a position; can't touch A's
  perform tests.throws(format($s$insert into public.last_locations (id, trip_id, user_id, lat, lng) values (gen_random_uuid(), %L, auth.uid(), 1, 1)$s$, trip), 'location without share');
  insert into public.location_shares (trip_id, user_id, ends_at) values (trip, auth.uid(), now() + interval '2 hours');
  insert into public.last_locations (id, trip_id, user_id, lat, lng, battery) values (gen_random_uuid(), trip, auth.uid(), 15.4, 73.9, 0.8);
  perform tests.assert(tests.affected(format('update public.last_locations set lat = 0 where user_id = %L', 'aaaaaaaa-0000-4000-8000-000000000001')) = 0, 'edit others location');
  perform tests.throws(format($s$insert into public.location_shares (trip_id, user_id, ends_at) values (%L, 'aaaaaaaa-0000-4000-8000-000000000001', now() + interval '1 hour')$s$, trip), 'share for someone else');
  -- SOS receipt: B can mark seen but not delivered
  perform tests.assert(tests.affected($s$update public.sos_receipts set seen_at = now() where user_id = auth.uid()$s$) = 1, 'mark seen');
  -- a recipient can record delivery on their own receipt once (see 70_sos_test), not on someone else's
  perform tests.assert(tests.affected($s$update public.sos_receipts set delivered_at = now() where user_id <> auth.uid()$s$) = 0, 'mark others delivered');
  -- SOS content can't be altered
  perform tests.assert(tests.affected($s$update public.sos_alerts set resolved_at = now() where id = '88888888-0000-4000-8000-000000000001'$s$) = 0, 'member resolves others sos');
  -- Memories of A can't be deleted by B
  perform tests.assert(tests.affected(format('delete from public.memories where user_id = %L', 'aaaaaaaa-0000-4000-8000-000000000001')) = 0, 'delete others memory');
  perform tests.assert(tests.count('select 1 from public.purchases') = 1, 'member reads trip purchases');
end $$;

-- A, organizer
select tests.login('aaaaaaaa-0000-4000-8000-000000000001');
do $$
declare trip uuid := '22222222-0000-4000-8000-000000000001';
begin
  perform tests.assert(tests.affected(format('update public.trips set name = %L, pass_active = true where id = %L', 'Goa 2026', trip)) = 1, 'organizer renames trip');
  perform tests.assert((select pass_active from public.trips where id = trip) = false, 'client set pass_active');
  perform tests.assert(tests.affected($s$update public.profiles set plus_active = true, display_name = 'Arjun K' where id = auth.uid()$s$) = 1, 'update own profile');
  perform tests.assert((select plus_active from public.profiles where id = auth.uid()) = false, 'client set plus_active');
  perform tests.assert(tests.affected($s$update public.ideas set status = 'agreed', approved_by = auth.uid() where id = '33333333-0000-4000-8000-000000000001'$s$) = 1, 'organizer approves');
  -- the sender can resolve their SOS but not rewrite it
  perform tests.throws($s$update public.sos_alerts set message = 'x' where id = '88888888-0000-4000-8000-000000000001'$s$, 'alter sos');
  perform tests.throws($s$update public.sos_alerts set dispatched_at = now() where id = '88888888-0000-4000-8000-000000000001'$s$, 'fake dispatch');
  perform tests.assert(tests.affected($s$update public.sos_alerts set resolved_at = now() where id = '88888888-0000-4000-8000-000000000001'$s$) = 1, 'sender resolves');
  perform tests.assert((select resolved_by = auth.uid() from public.sos_alerts where id = '88888888-0000-4000-8000-000000000001'), 'resolved_by set');
  -- receiver confirms the paid settlement
  perform tests.assert(tests.affected($s$update public.settlements set status = 'confirmed' where id = '77777777-0000-4000-8000-000000000001'$s$) = 1, 'receiver confirms');
  perform tests.assert((select confirmed_at is not null from public.settlements where id = '77777777-0000-4000-8000-000000000001'), 'confirmed_at set');
  -- organizer can add a group member (D) to the trip but not an outsider (C)
  insert into public.trip_members (trip_id, user_id) values (trip, 'aaaaaaaa-0000-4000-8000-000000000004');
  perform tests.throws(format($s$insert into public.trip_members (trip_id, user_id) values (%L, 'aaaaaaaa-0000-4000-8000-000000000003')$s$, trip), 'add outsider');
  perform tests.assert(tests.affected($s$delete from public.trip_members where user_id = 'aaaaaaaa-0000-4000-8000-000000000004'$s$) = 1, 'organizer removes member');
  -- expense paid by an outsider is rejected
  perform tests.throws(format($s$insert into public.expenses (trip_id, description, amount_paise, paid_by, split_type, created_by) values (%L, 'x', 100, 'aaaaaaaa-0000-4000-8000-000000000003', 'equal', auth.uid())$s$, trip), 'payer outside trip');
end $$;

-- D: group member but not on the trip: sees the trip card, not its data
select tests.login('aaaaaaaa-0000-4000-8000-000000000004');
do $$ begin
  perform tests.assert(tests.count('select 1 from public.trips') = 1, 'group member sees group trip');
  perform tests.assert(tests.count('select 1 from public.expenses') = 0, 'group-only member reads expenses (should be on trip first)');
end $$;
rollback;
