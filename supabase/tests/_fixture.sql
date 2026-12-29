-- Fixture (run as the superuser): A organizes trip T in group G; B is a trip member;
-- D is in the group but not on the trip; C is an outsider.
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.dev', '{"display_name":"Arjun","is_adult_confirmed":true}'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'b@test.dev', '{"display_name":"Priya","is_adult_confirmed":true}'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'c@test.dev', '{"display_name":"Outsider","is_adult_confirmed":true}'),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'd@test.dev', '{"display_name":"Dev","is_adult_confirmed":true}'),
  ('aaaaaaaa-0000-4000-8000-000000000005', 'e@test.dev', '{"display_name":"Minor"}');
update public.profile_contacts set upi_vpa = 'priya@okicici' where id = 'aaaaaaaa-0000-4000-8000-000000000002';

insert into public.groups (id, name, created_by) values
  ('11111111-0000-4000-8000-000000000001', 'The Usual Suspects', 'aaaaaaaa-0000-4000-8000-000000000001');
insert into public.group_members (group_id, user_id, role) values
  ('11111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'organizer'),
  ('11111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002', 'member'),
  ('11111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000004', 'member');
insert into public.trips (id, group_id, name, destination_name, start_date, end_date, dates_fixed, created_by) values
  ('22222222-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001', 'Goa Getaway', 'Goa',
   current_date - 1, current_date + 2, true, 'aaaaaaaa-0000-4000-8000-000000000001');
insert into public.trip_members (trip_id, user_id, role) values
  ('22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'organizer'),
  ('22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002', 'member');

insert into public.ideas (id, trip_id, title, created_by) values
  ('33333333-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'Dudhsagar falls', 'aaaaaaaa-0000-4000-8000-000000000001');
insert into public.votes (id, idea_id, trip_id, user_id, value) values
  (gen_random_uuid(), '33333333-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 1);
insert into public.plan_items (id, trip_id, day, sort_key, title, created_by) values
  ('44444444-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', current_date, 'a0', 'Beach', 'aaaaaaaa-0000-4000-8000-000000000001');
insert into public.todos (id, trip_id, title, sort_key, created_by) values
  ('55555555-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'Book stay', 'a0', 'aaaaaaaa-0000-4000-8000-000000000001');
insert into public.expenses (id, trip_id, description, amount_paise, paid_by, split_type, created_by) values
  ('66666666-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'Dinner', 100000, 'aaaaaaaa-0000-4000-8000-000000000001', 'equal', 'aaaaaaaa-0000-4000-8000-000000000001');
insert into public.expense_shares (id, expense_id, trip_id, user_id, amount_paise) values
  (gen_random_uuid(), '66666666-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 50000),
  (gen_random_uuid(), '66666666-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002', 50000);
insert into public.settlements (id, trip_id, from_user, to_user, amount_paise, created_by) values
  ('77777777-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 50000, 'aaaaaaaa-0000-4000-8000-000000000002');
insert into public.location_shares (trip_id, user_id, ends_at) values
  ('22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', now() + interval '1 day');
insert into public.last_locations (id, trip_id, user_id, lat, lng) values
  (gen_random_uuid(), '22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 15.5, 73.8);
insert into public.sos_alerts (id, trip_id, user_id, client_created_at) values
  ('88888888-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', now());
insert into public.sos_receipts (id, alert_id, trip_id, user_id) values
  (gen_random_uuid(), '88888888-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002');
insert into public.memories (trip_id, user_id, caption) values
  ('22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'Sunset');
insert into public.purchases (trip_id, user_id, product, store, status) values
  ('22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'trip_pass', 'app_store', 'active');
insert into public.invites (code, trip_id, created_by) values
  ('GOATRIP1', '22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001');
insert into public.invites (code, group_id, created_by) values
  ('GROUP001', '11111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001');
