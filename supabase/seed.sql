-- Local demo data: "The Usual Suspects" (4 members) with Goa (27 Sep–1 Oct) and Munnar (18–21 Dec).
-- Sign in as arjun@demo.getaway.app / getaway-demo (also priya@, rahul@, sneha@).
do $$
declare
  arjun uuid := 'a0000000-0000-4000-8000-000000000001';
  priya uuid := 'a0000000-0000-4000-8000-000000000002';
  rahul uuid := 'a0000000-0000-4000-8000-000000000003';
  sneha uuid := 'a0000000-0000-4000-8000-000000000004';
  grp uuid := 'b0000000-0000-4000-8000-000000000001';
  goa uuid := 'c0000000-0000-4000-8000-000000000001';
  munnar uuid := 'c0000000-0000-4000-8000-000000000002';
  u record;
  i uuid;
begin
  for u in select * from (values
      (arjun, 'arjun@demo.getaway.app', 'Arjun'),
      (priya, 'priya@demo.getaway.app', 'Priya'),
      (rahul, 'rahul@demo.getaway.app', 'Rahul'),
      (sneha, 'sneha@demo.getaway.app', 'Sneha')) as t(id, email, name)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('getaway-demo', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('display_name', u.name, 'is_adult_confirmed', true, 'terms_version', '2026-11-1'),
      now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
            'email', now(), now(), now());
  end loop;

  update public.profile_contacts set upi_vpa = 'arjun@okicici' where id = arjun;
  update public.profile_contacts set upi_vpa = 'priya@ybl' where id = priya;
  update public.profile_contacts set upi_vpa = 'rahul@oksbi' where id = rahul;

  insert into public.groups (id, name, created_by) values (grp, 'The Usual Suspects', arjun);
  insert into public.group_members (group_id, user_id, role) values
    (grp, arjun, 'organizer'), (grp, priya, 'member'), (grp, rahul, 'member'), (grp, sneha, 'member');

  insert into public.trips (id, group_id, name, destination_place_id, destination_name, destination_lat, destination_lng,
                            start_date, end_date, dates_fixed, created_by) values
    (goa, grp, 'Goa Getaway', 'ChIJQbc2YxC6vzsRkkDzYv-H-Oo', 'Goa, India', 15.2993, 74.1240, '2026-09-27', '2026-10-01', true, arjun),
    (munnar, grp, 'Munnar Getaway', 'ChIJbU60yXAWBjsR4E9HV_uI0Ss', 'Munnar, Kerala, India', 10.0889, 77.0595, '2026-12-18', '2026-12-21', true, arjun);
  insert into public.trip_members (trip_id, user_id, role) values
    (goa, arjun, 'organizer'), (goa, priya, 'member'), (goa, rahul, 'member'), (goa, sneha, 'member'),
    (munnar, arjun, 'organizer'), (munnar, priya, 'member'), (munnar, rahul, 'member'), (munnar, sneha, 'member');

  -- Munnar: ideas, votes, plan, to-dos
  insert into public.ideas (id, trip_id, type, title, place_name, lat, lng, created_by) values
    ('d0000000-0000-4000-8000-000000000001', munnar, 'place', 'Kolukkumalai sunrise jeep safari', 'Kolukkumalai Tea Estate', 10.0730, 77.2210, priya),
    ('d0000000-0000-4000-8000-000000000002', munnar, 'place', 'Eravikulam National Park', 'Eravikulam National Park', 10.1690, 77.0600, arjun),
    ('d0000000-0000-4000-8000-000000000003', munnar, 'restaurant', 'Saravana Bhavan for breakfast', 'Saravana Bhavan Munnar', 10.0880, 77.0610, rahul),
    ('d0000000-0000-4000-8000-000000000004', munnar, 'activity', 'Tea museum tour', 'KDHP Tea Museum', 10.0960, 77.0560, sneha);
  for u in select * from (values
      ('d0000000-0000-4000-8000-000000000001'::uuid, arjun, 1), ('d0000000-0000-4000-8000-000000000001'::uuid, priya, 1),
      ('d0000000-0000-4000-8000-000000000001'::uuid, rahul, 1), ('d0000000-0000-4000-8000-000000000002'::uuid, arjun, 1),
      ('d0000000-0000-4000-8000-000000000002'::uuid, sneha, -1), ('d0000000-0000-4000-8000-000000000004'::uuid, sneha, 1)) as t(idea, usr, val)
  loop
    insert into public.votes (id, idea_id, trip_id, user_id, value)
    values (public.natural_id('vote:' || u.idea || ':' || u.usr), u.idea, munnar, u.usr, u.val);
  end loop;
  insert into public.plan_items (trip_id, day, sort_key, title, time, place_name, lat, lng, idea_id, created_by) values
    (munnar, '2026-12-18', 'a0', 'Drive up from Kochi', '07:00', 'Kochi', 9.9312, 76.2673, null, arjun),
    (munnar, '2026-12-18', 'a1', 'Check in at the homestay', '13:00', 'Chithirapuram', 10.0560, 77.0450, null, arjun),
    (munnar, '2026-12-19', 'a0', 'Kolukkumalai sunrise jeep safari', '04:30', 'Kolukkumalai Tea Estate', 10.0730, 77.2210,
     'd0000000-0000-4000-8000-000000000001', priya);
  insert into public.todos (trip_id, title, assignee_id, sort_key, done, created_by) values
    (munnar, 'Book stay', arjun, 'a0', true, arjun),
    (munnar, 'Book travel', rahul, 'a1', false, arjun),
    (munnar, 'Download offline maps', null, 'a2', false, arjun),
    (munnar, 'Share ID copies', sneha, 'a3', false, arjun);

  -- Goa: expenses to settle (₹1,000 ÷ 3 included)
  i := 'e0000000-0000-4000-8000-000000000001';
  insert into public.expenses (id, trip_id, description, amount_paise, paid_by, split_type, spent_on, created_by)
    values (i, goa, 'Villa in Anjuna', 2400000, arjun, 'equal', '2026-09-27', arjun);
  insert into public.expense_shares (id, expense_id, trip_id, user_id, amount_paise) values
    (public.natural_id('share:' || i || ':' || arjun), i, goa, arjun, 600000),
    (public.natural_id('share:' || i || ':' || priya), i, goa, priya, 600000),
    (public.natural_id('share:' || i || ':' || rahul), i, goa, rahul, 600000),
    (public.natural_id('share:' || i || ':' || sneha), i, goa, sneha, 600000);
  i := 'e0000000-0000-4000-8000-000000000002';
  insert into public.expenses (id, trip_id, description, amount_paise, paid_by, split_type, spent_on, created_by)
    values (i, goa, 'Scooter rentals', 100000, priya, 'equal', '2026-09-28', priya);
  insert into public.expense_shares (id, expense_id, trip_id, user_id, amount_paise) values
    (public.natural_id('share:' || i || ':' || priya), i, goa, priya, 33334),
    (public.natural_id('share:' || i || ':' || rahul), i, goa, rahul, 33333),
    (public.natural_id('share:' || i || ':' || sneha), i, goa, sneha, 33333);
  i := 'e0000000-0000-4000-8000-000000000003';
  insert into public.expenses (id, trip_id, description, amount_paise, paid_by, split_type, spent_on, created_by)
    values (i, goa, 'Dinner at Thalassa', 845050, rahul, 'equal', '2026-09-29', rahul);
  insert into public.expense_shares (id, expense_id, trip_id, user_id, amount_paise) values
    (public.natural_id('share:' || i || ':' || arjun), i, goa, arjun, 211263),
    (public.natural_id('share:' || i || ':' || priya), i, goa, priya, 211263),
    (public.natural_id('share:' || i || ':' || rahul), i, goa, rahul, 211262),
    (public.natural_id('share:' || i || ':' || sneha), i, goa, sneha, 211262);
end $$;
