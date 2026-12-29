-- Live location pings go over Realtime Broadcast on private channel "trip:<trip_id>:loc".
-- Only members of that trip may send or receive on it (Realtime Authorization via RLS).
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'realtime' and table_name = 'messages') then
    execute $p$
      create policy trip_loc_receive on realtime.messages for select to authenticated
      using (
        realtime.messages.extension = 'broadcast'
        and (select realtime.topic()) ~ '^trip:[0-9a-f-]{36}:(loc|sos)$'
        and public.is_trip_member(split_part((select realtime.topic()), ':', 2)::uuid)
      )
    $p$;
    execute $p$
      create policy trip_loc_send on realtime.messages for insert to authenticated
      with check (
        realtime.messages.extension = 'broadcast'
        and (select realtime.topic()) ~ '^trip:[0-9a-f-]{36}:(loc|sos)$'
        and public.is_trip_member(split_part((select realtime.topic()), ':', 2)::uuid)
      )
    $p$;
  end if;
end $$;

-- A trip that has ended can't receive new shares (also enforced for positions in guard_last_location).
-- Stopping all of a user's shares when they withdraw consent:
create or replace function public.stop_all_location_sharing()
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.location_shares set stopped_at = now()
   where user_id = (select auth.uid()) and stopped_at is null;
  delete from public.last_locations where user_id = (select auth.uid());
end;
$$;
revoke execute on function public.stop_all_location_sharing() from anon, public;
grant execute on function public.stop_all_location_sharing() to authenticated;
