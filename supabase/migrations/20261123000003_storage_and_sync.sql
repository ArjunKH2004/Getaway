-- Storage buckets (private) for receipts and memories, and the PowerSync publication.
-- Object paths are "<trip_id>/<user_id>/<file>" so policies can check membership from the path.

do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public)
    values ('receipts', 'receipts', false), ('memories', 'memories', false), ('avatars', 'avatars', false)
    on conflict (id) do nothing;

    execute $p$
      create policy trip_files_select on storage.objects for select to authenticated
      using (bucket_id in ('receipts', 'memories')
             and public.is_trip_member(((storage.foldername(name))[1])::uuid))
    $p$;
    execute $p$
      create policy trip_files_insert on storage.objects for insert to authenticated
      with check (bucket_id in ('receipts', 'memories')
                  and (storage.foldername(name))[2] = (select auth.uid())::text
                  and public.is_trip_member(((storage.foldername(name))[1])::uuid))
    $p$;
    execute $p$
      create policy trip_files_delete on storage.objects for delete to authenticated
      using (bucket_id in ('receipts', 'memories')
             and ((storage.foldername(name))[2] = (select auth.uid())::text
                  or public.is_trip_organizer(((storage.foldername(name))[1])::uuid)))
    $p$;
    execute $p$
      create policy avatars_select on storage.objects for select to authenticated
      using (bucket_id = 'avatars' and public.shares_group_or_trip_with(((storage.foldername(name))[1])::uuid))
    $p$;
    execute $p$
      create policy avatars_write on storage.objects for insert to authenticated
      with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
    $p$;
    execute $p$
      create policy avatars_delete on storage.objects for delete to authenticated
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
    $p$;
  end if;
end $$;

-- PowerSync replicates from this publication (see powersync/sync-config.yaml).
-- purchases and push_tokens / consents are included so the app can read entitlement and consent state offline.
drop publication if exists powersync;
create publication powersync for table
  public.profiles, public.profile_contacts, public.user_settings,
  public.groups, public.group_members, public.trips, public.trip_members, public.invites,
  public.ideas, public.votes, public.plan_items, public.todos,
  public.expenses, public.expense_shares, public.settlements,
  public.location_shares, public.last_locations, public.sos_alerts, public.sos_receipts,
  public.memories, public.purchases, public.consents;
