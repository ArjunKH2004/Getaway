-- Local development seed. Runs after migrations on `supabase db reset`.
-- Demo logins (local only): asha@example.com / ben@ / chitra@ / dev@  — password: getaway-demo-1
-- Never run this against production.

do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('a0000000-0000-4000-8000-000000000001'::uuid, 'asha@example.com',   'Asha'),
      ('b0000000-0000-4000-8000-000000000002'::uuid, 'ben@example.com',    'Ben'),
      ('c0000000-0000-4000-8000-000000000003'::uuid, 'chitra@example.com', 'Chitra'),
      ('d0000000-0000-4000-8000-000000000004'::uuid, 'dev@example.com',    'Dev')
    ) as t(id, email, name)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
            extensions.crypt('getaway-demo-1', extensions.gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}',
            jsonb_build_object('full_name', u.name, 'is_adult_confirmed', true),
            now(), now(), '', '', '', '')
    on conflict (id) do nothing;

    insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id::text, u.id,
            jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
            'email', now(), now(), now())
    on conflict do nothing;
  end loop;
end;
$$;

insert into public.profile_private (id, upi_vpa) values
  ('a0000000-0000-4000-8000-000000000001', 'asha.demo@okaxis'),
  ('b0000000-0000-4000-8000-000000000002', 'ben.demo@oksbi'),
  ('c0000000-0000-4000-8000-000000000003', 'chitra.demo@ybl')
on conflict (id) do nothing;

-- Group: The Usual Suspects (Asha owns it; trigger adds her as owner)
insert into public.groups (id, name, created_by) values
  ('10000000-0000-4000-8000-000000000001', 'The Usual Suspects', 'a0000000-0000-4000-8000-000000000001')
on conflict do nothing;
insert into public.group_members (group_id, user_id, role) values
  ('10000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002', 'member'),
  ('10000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000003', 'member'),
  ('10000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000004', 'member')
on conflict do nothing;

-- Trips (trigger adds Asha as organizer)
insert into public.trips (id, group_id, name, destination_name, destination_lat, destination_lng,
                          start_date, end_date, created_by) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Goa Getaway',
   'Goa, India', 15.2993, 74.1240, '2026-09-27', '2026-10-01', 'a0000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Munnar Getaway',
   'Munnar, Kerala', 10.0889, 77.0595, '2026-12-18', '2026-12-21', 'a0000000-0000-4000-8000-000000000001')
on conflict do nothing;

insert into public.trip_members (trip_id, user_id, role) values
  ('20000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002', 'member'),
  ('20000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000003', 'member'),
  ('20000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000004', 'member'),
  ('20000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'member'),
  ('20000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000003', 'member')
on conflict do nothing;

insert into public.invites (code, trip_id, created_by) values
  ('MUNNAR26', '20000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001')
on conflict do nothing;

-- Munnar: ideas, plan, to-dos
insert into public.ideas (id, trip_id, kind, title, place_name, lat, lng, created_by) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 'place',
   'Sunrise at Kolukkumalai', 'Kolukkumalai Tea Estate', 10.0716, 77.2219, 'b0000000-0000-4000-8000-000000000002'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'place',
   'Eravikulam National Park', 'Eravikulam National Park', 10.1500, 77.0600, 'c0000000-0000-4000-8000-000000000003'),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000002', 'restaurant',
   'Dinner at Saravana Bhavan', 'Saravana Bhavan Munnar', 10.0880, 77.0600, 'a0000000-0000-4000-8000-000000000001')
on conflict do nothing;

insert into public.votes (idea_id, trip_id, user_id, value) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 1),
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 1),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000003', 1)
on conflict do nothing;

insert into public.plan_items (trip_id, day, sort_key, title, start_time, place_name, lat, lng, idea_id, created_by) values
  ('20000000-0000-4000-8000-000000000002', '2026-12-19', 'a0', 'Sunrise at Kolukkumalai', '04:30',
   'Kolukkumalai Tea Estate', 10.0716, 77.2219, '30000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002', '2026-12-19', 'a1', 'Breakfast and tea factory', '09:00',
   'Kolukkumalai Tea Factory', 10.0700, 77.2200, null, 'a0000000-0000-4000-8000-000000000001')
on conflict do nothing;

insert into public.todos (trip_id, title, assignee_id, sort_key, created_by) values
  ('20000000-0000-4000-8000-000000000002', 'Book the homestay', 'a0000000-0000-4000-8000-000000000001', 'a0', 'a0000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002', 'Book jeep for Kolukkumalai', 'b0000000-0000-4000-8000-000000000002', 'a1', 'a0000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002', 'Download offline maps', null, 'a2', 'a0000000-0000-4000-8000-000000000001')
on conflict do nothing;

-- Goa: expenses (₹ amounts in paise) and one confirmed settlement
insert into public.expenses (id, trip_id, description, amount_paise, paid_by, split_type, spent_on, created_by) values
  ('40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Villa, 4 nights', 2400000,
   'a0000000-0000-4000-8000-000000000001', 'equal', '2026-09-27', 'a0000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'Scooter rentals', 360000,
   'b0000000-0000-4000-8000-000000000002', 'equal', '2026-09-28', 'b0000000-0000-4000-8000-000000000002'),
  ('40000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'Dinner at Thalassa', 1000000,
   'c0000000-0000-4000-8000-000000000003', 'equal', '2026-09-29', 'c0000000-0000-4000-8000-000000000003')
on conflict do nothing;

insert into public.expense_shares (expense_id, trip_id, user_id, amount_paise)
select e.id, e.trip_id, m.user_id,
       e.amount_paise / 4 + case when row_number() over (partition by e.id order by m.user_id)
                                      <= e.amount_paise % 4 then 1 else 0 end
from public.expenses e
join public.trip_members m on m.trip_id = e.trip_id
where e.trip_id = '20000000-0000-4000-8000-000000000001'
on conflict do nothing;

insert into public.settlements (trip_id, from_user, to_user, amount_paise, method, status, paid_at, confirmed_at) values
  ('20000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000004',
   'a0000000-0000-4000-8000-000000000001', 500000, 'upi', 'confirmed', now(), now());

-- Seed rows shouldn't trigger pushes.
delete from public.notification_outbox;
