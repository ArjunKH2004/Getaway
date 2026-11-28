-- Getaway: membership helpers, privileges and row-level security.
-- Helpers are SECURITY DEFINER so policies can check membership without
-- recursing into the RLS of the membership tables themselves.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function private.try_uuid(p text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return p::uuid;
exception when others then
  return null;
end;
$$;

create or replace function private.is_group_member(p_group uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group and user_id = (select auth.uid())
  );
$$;

create or replace function private.is_group_owner(p_group uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group and user_id = (select auth.uid()) and role = 'owner'
  );
$$;

create or replace function private.is_trip_member(p_trip uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = p_trip and user_id = (select auth.uid())
  );
$$;

create or replace function private.is_trip_organizer(p_trip uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = p_trip and user_id = (select auth.uid()) and role = 'organizer'
  );
$$;

-- Is `p_user` a member of trip `p_trip`? (used to validate payers, assignees...)
create or replace function private.user_in_trip(p_trip uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trip_members where trip_id = p_trip and user_id = p_user
  );
$$;

-- Does the current user share any group or trip with `p_other`?
create or replace function private.shares_space_with(p_other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
      select 1
      from public.group_members a
      join public.group_members b on b.group_id = a.group_id
      where a.user_id = (select auth.uid()) and b.user_id = p_other)
    or exists (
      select 1
      from public.trip_members a
      join public.trip_members b on b.trip_id = a.trip_id
      where a.user_id = (select auth.uid()) and b.user_id = p_other);
$$;

create or replace function private.can_edit_expense(p_expense uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.expenses e
    where e.id = p_expense
      and exists (select 1 from public.trip_members m
                  where m.trip_id = e.trip_id and m.user_id = (select auth.uid()))
      and (e.created_by = (select auth.uid())
           or e.paid_by = (select auth.uid())
           or exists (select 1 from public.trip_members m
                      where m.trip_id = e.trip_id and m.user_id = (select auth.uid())
                        and m.role = 'organizer'))
  );
$$;

-- Live location can only be written while the user has an active share.
create or replace function private.has_active_share(p_trip uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.location_shares
    where trip_id = p_trip and user_id = (select auth.uid())
      and stopped_at is null and ends_at > now()
  );
$$;

-- Realtime channel topics look like "trip:{trip_id}" or "trip:{trip_id}:loc".
create or replace function private.can_use_trip_topic(p_topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select split_part(p_topic, ':', 1) = 'trip'
     and private.is_trip_member(private.try_uuid(split_part(p_topic, ':', 2)));
$$;

grant usage on schema private to authenticated, service_role;
grant execute on all functions in schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Privileges: the API (PostgREST/PowerSync) acts as `authenticated`.
-- Anonymous users get nothing except public.preview_invite (granted later).
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

-- Server-only tables
revoke all on public.notification_outbox from authenticated;
revoke insert, update, delete on public.travel_times from authenticated;
revoke insert, update, delete on public.purchases from authenticated;
revoke insert, update, delete on public.user_entitlements from authenticated;
revoke update, delete on public.consents from authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_space_with(id));
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- profile_private: only yourself
create policy profile_private_all on public.profile_private for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- groups
create policy groups_select on public.groups for select to authenticated
  using (private.is_group_member(id) or created_by = (select auth.uid()));
create policy groups_insert on public.groups for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy groups_update on public.groups for update to authenticated
  using (private.is_group_owner(id)) with check (private.is_group_owner(id));
create policy groups_delete on public.groups for delete to authenticated
  using (private.is_group_owner(id));

-- group_members: added by triggers / join_with_invite only
create policy group_members_select on public.group_members for select to authenticated
  using (private.is_group_member(group_id));
create policy group_members_update on public.group_members for update to authenticated
  using (private.is_group_owner(group_id)) with check (private.is_group_owner(group_id));
create policy group_members_delete on public.group_members for delete to authenticated
  using (user_id = (select auth.uid()) or private.is_group_owner(group_id));

-- trips: group members can see that a trip exists; its contents need trip membership
create policy trips_select on public.trips for select to authenticated
  using (private.is_trip_member(id) or private.is_group_member(group_id)
         or created_by = (select auth.uid()));
create policy trips_insert on public.trips for insert to authenticated
  with check (private.is_group_member(group_id) and created_by = (select auth.uid()));
create policy trips_update on public.trips for update to authenticated
  using (private.is_trip_organizer(id)) with check (private.is_trip_organizer(id));
create policy trips_delete on public.trips for delete to authenticated
  using (private.is_trip_organizer(id));

-- trip_members
create policy trip_members_select on public.trip_members for select to authenticated
  using (private.is_trip_member(trip_id));
create policy trip_members_insert on public.trip_members for insert to authenticated
  with check (private.is_trip_organizer(trip_id));
create policy trip_members_update on public.trip_members for update to authenticated
  using (private.is_trip_organizer(trip_id)) with check (private.is_trip_organizer(trip_id));
create policy trip_members_delete on public.trip_members for delete to authenticated
  using (user_id = (select auth.uid()) or private.is_trip_organizer(trip_id));

-- invites
create policy invites_select on public.invites for select to authenticated
  using (created_by = (select auth.uid())
         or (trip_id is not null and private.is_trip_organizer(trip_id))
         or (trip_id is null and private.is_group_owner(group_id)));
create policy invites_insert on public.invites for insert to authenticated
  with check (created_by = (select auth.uid())
              and ((trip_id is not null and private.is_trip_member(trip_id))
                   or (trip_id is null and private.is_group_member(group_id))));
create policy invites_update on public.invites for update to authenticated
  using (created_by = (select auth.uid())
         or (trip_id is not null and private.is_trip_organizer(trip_id)));
create policy invites_delete on public.invites for delete to authenticated
  using (created_by = (select auth.uid())
         or (trip_id is not null and private.is_trip_organizer(trip_id)));

-- ideas: any member adds; creator or organizer edits/deletes
create policy ideas_select on public.ideas for select to authenticated
  using (private.is_trip_member(trip_id));
create policy ideas_insert on public.ideas for insert to authenticated
  with check (private.is_trip_member(trip_id) and created_by = (select auth.uid()));
create policy ideas_update on public.ideas for update to authenticated
  using (private.is_trip_member(trip_id)
         and (created_by = (select auth.uid()) or private.is_trip_organizer(trip_id)))
  with check (private.is_trip_member(trip_id));
create policy ideas_delete on public.ideas for delete to authenticated
  using (created_by = (select auth.uid()) or private.is_trip_organizer(trip_id));

-- votes: your own vote only
create policy votes_select on public.votes for select to authenticated
  using (private.is_trip_member(trip_id));
create policy votes_insert on public.votes for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_trip_member(trip_id));
create policy votes_update on public.votes for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and private.is_trip_member(trip_id));
create policy votes_delete on public.votes for delete to authenticated
  using (user_id = (select auth.uid()));

-- plan_items and todos: collaborative (any member edits and reorders)
create policy plan_items_select on public.plan_items for select to authenticated
  using (private.is_trip_member(trip_id));
create policy plan_items_insert on public.plan_items for insert to authenticated
  with check (private.is_trip_member(trip_id));
create policy plan_items_update on public.plan_items for update to authenticated
  using (private.is_trip_member(trip_id)) with check (private.is_trip_member(trip_id));
create policy plan_items_delete on public.plan_items for delete to authenticated
  using (private.is_trip_member(trip_id)
         and (created_by = (select auth.uid()) or private.is_trip_organizer(trip_id)));

create policy todos_select on public.todos for select to authenticated
  using (private.is_trip_member(trip_id));
create policy todos_insert on public.todos for insert to authenticated
  with check (private.is_trip_member(trip_id));
create policy todos_update on public.todos for update to authenticated
  using (private.is_trip_member(trip_id)) with check (private.is_trip_member(trip_id));
create policy todos_delete on public.todos for delete to authenticated
  using (private.is_trip_member(trip_id)
         and (created_by = (select auth.uid()) or private.is_trip_organizer(trip_id)));

-- expenses
create policy expenses_select on public.expenses for select to authenticated
  using (private.is_trip_member(trip_id));
create policy expenses_insert on public.expenses for insert to authenticated
  with check (private.is_trip_member(trip_id)
              and created_by = (select auth.uid())
              and private.user_in_trip(trip_id, paid_by));
create policy expenses_update on public.expenses for update to authenticated
  using (private.can_edit_expense(id))
  with check (private.is_trip_member(trip_id) and private.user_in_trip(trip_id, paid_by));
create policy expenses_delete on public.expenses for delete to authenticated
  using (private.can_edit_expense(id));

create policy expense_shares_select on public.expense_shares for select to authenticated
  using (private.is_trip_member(trip_id));
create policy expense_shares_insert on public.expense_shares for insert to authenticated
  with check (private.can_edit_expense(expense_id));
create policy expense_shares_update on public.expense_shares for update to authenticated
  using (private.can_edit_expense(expense_id)) with check (private.can_edit_expense(expense_id));
create policy expense_shares_delete on public.expense_shares for delete to authenticated
  using (private.can_edit_expense(expense_id));

-- settlements: payer or receiver creates and updates; never deleted (cancel instead)
create policy settlements_select on public.settlements for select to authenticated
  using (private.is_trip_member(trip_id));
create policy settlements_insert on public.settlements for insert to authenticated
  with check (private.is_trip_member(trip_id)
              and (from_user = (select auth.uid()) or to_user = (select auth.uid()))
              and private.user_in_trip(trip_id, from_user)
              and private.user_in_trip(trip_id, to_user));
create policy settlements_update on public.settlements for update to authenticated
  using (from_user = (select auth.uid()) or to_user = (select auth.uid()))
  with check (private.is_trip_member(trip_id));

-- location_shares: only your own
create policy location_shares_select on public.location_shares for select to authenticated
  using (private.is_trip_member(trip_id));
create policy location_shares_insert on public.location_shares for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_trip_member(trip_id));
create policy location_shares_update on public.location_shares for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and private.is_trip_member(trip_id));

-- last_locations: write only while sharing; trip members read
create policy last_locations_select on public.last_locations for select to authenticated
  using (private.is_trip_member(trip_id));
create policy last_locations_insert on public.last_locations for insert to authenticated
  with check (user_id = (select auth.uid()) and private.has_active_share(trip_id));
create policy last_locations_update on public.last_locations for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and private.has_active_share(trip_id));
create policy last_locations_delete on public.last_locations for delete to authenticated
  using (user_id = (select auth.uid()));

-- sos_alerts
create policy sos_alerts_select on public.sos_alerts for select to authenticated
  using (private.is_trip_member(trip_id));
create policy sos_alerts_insert on public.sos_alerts for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_trip_member(trip_id));
create policy sos_alerts_update on public.sos_alerts for update to authenticated
  using (user_id = (select auth.uid()) or private.is_trip_organizer(trip_id))
  with check (private.is_trip_member(trip_id));

-- sos_receipts: recipients record delivered/seen/responding on their own row
create policy sos_receipts_select on public.sos_receipts for select to authenticated
  using (private.is_trip_member(trip_id));
create policy sos_receipts_insert on public.sos_receipts for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_trip_member(trip_id));
create policy sos_receipts_update on public.sos_receipts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- memories
create policy memories_select on public.memories for select to authenticated
  using (private.is_trip_member(trip_id));
create policy memories_insert on public.memories for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_trip_member(trip_id));
create policy memories_update on public.memories for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy memories_delete on public.memories for delete to authenticated
  using (user_id = (select auth.uid()) or private.is_trip_organizer(trip_id));

-- travel_times: shared read-only cache
create policy travel_times_select on public.travel_times for select to authenticated
  using (true);

-- purchases and entitlements: read-only for the people they concern
create policy purchases_select on public.purchases for select to authenticated
  using (user_id = (select auth.uid())
         or (trip_id is not null and private.is_trip_member(trip_id)));
create policy user_entitlements_select on public.user_entitlements for select to authenticated
  using (user_id = (select auth.uid()));

-- personal tables
create policy push_tokens_all on public.push_tokens for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notification_prefs_all on public.notification_prefs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy consents_select on public.consents for select to authenticated
  using (user_id = (select auth.uid()));
create policy consents_insert on public.consents for insert to authenticated
  with check (user_id = (select auth.uid()));

-- notification_outbox: no policies => no access for authenticated (service role bypasses RLS)
