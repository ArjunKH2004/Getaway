-- Getaway: storage buckets and realtime channel authorization.

-- ---------------------------------------------------------------------------
-- Storage
-- Paths:
--   memories/{trip_id}/{user_id}/{uuid}.jpg   (trip members read; owner writes)
--   receipts/{trip_id}/{user_id}/{uuid}.jpg   (trip members read; owner writes)
--   avatars/{user_id}/{uuid}.jpg              (public read; owner writes)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('memories', 'memories', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic']),
  ('receipts', 'receipts', false, 5242880,  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']),
  ('avatars',  'avatars',  true,  2097152,  array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "trip files: members read"
  on storage.objects for select to authenticated
  using (bucket_id in ('memories', 'receipts')
         and private.is_trip_member(private.try_uuid((storage.foldername(name))[1])));

create policy "trip files: members upload their own"
  on storage.objects for insert to authenticated
  with check (bucket_id in ('memories', 'receipts')
              and private.is_trip_member(private.try_uuid((storage.foldername(name))[1]))
              and (storage.foldername(name))[2] = (select auth.uid())::text);

create policy "trip files: owner updates"
  on storage.objects for update to authenticated
  using (bucket_id in ('memories', 'receipts')
         and (storage.foldername(name))[2] = (select auth.uid())::text);

create policy "trip files: owner or organizer deletes"
  on storage.objects for delete to authenticated
  using (bucket_id in ('memories', 'receipts')
         and ((storage.foldername(name))[2] = (select auth.uid())::text
              or private.is_trip_organizer(private.try_uuid((storage.foldername(name))[1]))));

create policy "avatars: public read"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'avatars');

create policy "avatars: owner writes"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatars: owner updates"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatars: owner deletes"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- Realtime (private channels)
-- Clients join `trip:{trip_id}:loc` with { config: { private: true } } to send
-- and receive live-location broadcasts, and `trip:{trip_id}` for presence.
-- ---------------------------------------------------------------------------
create policy "trip channels: members receive"
  on realtime.messages for select to authenticated
  using (realtime.messages.extension in ('broadcast', 'presence')
         and private.can_use_trip_topic(realtime.topic()));

create policy "trip channels: members send"
  on realtime.messages for insert to authenticated
  with check (realtime.messages.extension in ('broadcast', 'presence')
              and private.can_use_trip_topic(realtime.topic()));
