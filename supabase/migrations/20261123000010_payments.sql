-- Entitlements: written only by payment webhooks (service role). Trip Pass unlocks a trip for
-- everyone on it; Plus unlocks pass features on every trip for the subscriber.

-- Trip pass is active while at least one active trip_pass purchase exists for the trip.
create or replace function public.recompute_trip_pass(p_trip uuid)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare active boolean;
begin
  select exists (select 1 from public.purchases p where p.trip_id = p_trip and p.product = 'trip_pass' and p.status = 'active')
    into active;
  update public.trips set pass_active = active where id = p_trip and pass_active is distinct from active;
  return active;
end;
$$;

create or replace function public.set_plus(p_user uuid, p_active boolean, p_expires timestamptz)
returns void language sql volatile security definer set search_path = '' as $$
  update public.profiles set plus_active = p_active, plus_expires_at = p_expires where id = p_user;
$$;

revoke execute on function public.recompute_trip_pass(uuid) from anon, authenticated, public;
revoke execute on function public.set_plus(uuid, boolean, timestamptz) from anon, authenticated, public;
grant execute on function public.recompute_trip_pass(uuid) to service_role;
grant execute on function public.set_plus(uuid, boolean, timestamptz) to service_role;

-- Plus expires on its own even if an EXPIRATION webhook is missed (called by the daily purge cron).
create or replace function public.expire_plus() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare n integer;
begin
  update public.profiles set plus_active = false where plus_active and plus_expires_at is not null and plus_expires_at < now();
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.expire_plus() from anon, authenticated, public;
