-- Account deletion helpers (DPDP: erasure). Called by the delete-account edge function (service role).

-- Before deleting a user: every trip / group they organize passes to the longest-standing other
-- member, or is deleted if nobody else is on it.
create or replace function public.prepare_account_deletion(p_user uuid)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare t record; g record; heir uuid; moved int := 0; removed int := 0;
begin
  for t in select tm.trip_id from public.trip_members tm where tm.user_id = p_user and tm.role = 'organizer' loop
    if exists (select 1 from public.trip_members x where x.trip_id = t.trip_id and x.user_id <> p_user and x.role = 'organizer') then
      continue; -- another organizer already
    end if;
    select x.user_id into heir from public.trip_members x where x.trip_id = t.trip_id and x.user_id <> p_user order by x.joined_at limit 1;
    if heir is null then
      delete from public.trips where id = t.trip_id; removed := removed + 1;
    else
      update public.trip_members set role = 'organizer' where trip_id = t.trip_id and user_id = heir; moved := moved + 1;
      update public.trips set created_by = heir where id = t.trip_id and created_by = p_user;
    end if;
  end loop;
  -- Trips created by the user but organized by someone else: hand over authorship.
  update public.trips tr set created_by = (select x.user_id from public.trip_members x where x.trip_id = tr.id and x.role = 'organizer' and x.user_id <> p_user limit 1)
   where tr.created_by = p_user and exists (select 1 from public.trip_members x where x.trip_id = tr.id and x.role = 'organizer' and x.user_id <> p_user);
  for g in select gm.group_id from public.group_members gm where gm.user_id = p_user and gm.role = 'organizer' loop
    if exists (select 1 from public.group_members x where x.group_id = g.group_id and x.user_id <> p_user and x.role = 'organizer') then continue; end if;
    select x.user_id into heir from public.group_members x where x.group_id = g.group_id and x.user_id <> p_user order by x.joined_at limit 1;
    if heir is null then delete from public.groups where id = g.group_id;
    else
      update public.group_members set role = 'organizer' where group_id = g.group_id and user_id = heir;
      update public.groups set created_by = heir where id = g.group_id and created_by = p_user;
    end if;
  end loop;
  update public.groups gr set created_by = (select x.user_id from public.group_members x where x.group_id = gr.id and x.user_id <> p_user order by x.joined_at limit 1)
   where gr.created_by = p_user and exists (select 1 from public.group_members x where x.group_id = gr.id and x.user_id <> p_user);
  -- Expenses someone else paid but this user created stay with the trip (created_by cascades would
  -- delete them): hand them to the payer.
  update public.expenses set created_by = paid_by where created_by = p_user and paid_by <> p_user;
  return jsonb_build_object('trips_handed_over', moved, 'trips_deleted', removed);
end;
$$;
revoke execute on function public.prepare_account_deletion(uuid) from anon, authenticated, public;
grant execute on function public.prepare_account_deletion(uuid) to service_role;
