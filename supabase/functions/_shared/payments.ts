import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';

/** Grant a Trip Pass for a trip (idempotent by external id) and recompute the trip's flag. */
export async function grantTripPass(db: SupabaseClient, p: { tripId: string; userId: string; store: string; eventId?: string | null; externalId: string }) {
  const { data: member } = await db.from('trip_members').select('id').eq('trip_id', p.tripId).eq('user_id', p.userId).maybeSingle();
  if (!member) throw new Error('Purchaser is not on this trip');
  const { error } = await db.from('purchases').upsert(
    { trip_id: p.tripId, user_id: p.userId, product: 'trip_pass', store: p.store, revenuecat_event_id: p.eventId ?? null, external_id: p.externalId, status: 'active' },
    { onConflict: 'revenuecat_event_id', ignoreDuplicates: true },
  );
  if (error) throw error;
  await db.rpc('recompute_trip_pass', { p_trip: p.tripId });
}

export async function revokeByExternalId(db: SupabaseClient, externalId: string, status: 'refunded' | 'revoked') {
  const { data } = await db.from('purchases').update({ status }).eq('external_id', externalId).select('trip_id');
  for (const r of data ?? []) if (r.trip_id) await db.rpc('recompute_trip_pass', { p_trip: r.trip_id });
}
