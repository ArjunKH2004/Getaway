// RevenueCat → Supabase entitlements. The only writer of Trip Pass / Plus state for store purchases.
// Configure in RevenueCat: Integrations → Webhooks, Authorization header = REVENUECAT_WEBHOOK_AUTH.
import { json } from '../_shared/cors.ts';
import { grantTripPass, revokeByExternalId } from '../_shared/payments.ts';
import { adminClient } from '../_shared/supabase.ts';
import { safeEqual } from '../../../src/lib/razorpay.ts';

const AUTH = Deno.env.get('REVENUECAT_WEBHOOK_AUTH') ?? '';
const STORE: Record<string, string> = { APP_STORE: 'app_store', PLAY_STORE: 'play_store', PROMOTIONAL: 'promotional' };

Deno.serve(async (req) => {
  if (!AUTH || !safeEqual(req.headers.get('Authorization') ?? '', AUTH)) return json({ error: 'Unauthorized' }, 401);
  const body = await req.json().catch(() => null);
  const e = body?.event;
  if (!e?.id || !e.type) return json({ error: 'Bad event' }, 400);
  const db = adminClient();

  // Idempotency: an event id we've already stored is acknowledged without changes.
  const { data: seen } = await db.from('purchases').select('id').eq('revenuecat_event_id', e.id).maybeSingle();
  if (seen) return json({ ok: true, duplicate: true });

  const userId: string = e.app_user_id;
  const product: string = e.product_id ?? '';
  const store = STORE[e.store] ?? 'other';
  const externalId: string = e.original_transaction_id ?? e.transaction_id ?? e.id;
  const isPass = product.startsWith('trip_pass');
  const isPlus = product.startsWith('plus_');

  try {
    if (e.type === 'TEST') return json({ ok: true });
    if (isPass && (e.type === 'NON_RENEWING_PURCHASE' || e.type === 'INITIAL_PURCHASE')) {
      const tripId = e.subscriber_attributes?.trip_id?.value;
      if (!tripId) return json({ error: 'trip_id attribute missing' }, 422);
      await grantTripPass(db, { tripId, userId, store, eventId: e.id, externalId });
    } else if (isPass && e.type === 'CANCELLATION') {
      // For one-off purchases a cancellation is a refund.
      await revokeByExternalId(db, externalId, 'refunded');
    } else if (isPlus) {
      const expires = e.expiration_at_ms ? new Date(e.expiration_at_ms).toISOString() : null;
      if (['INITIAL_PURCHASE', 'RENEWAL', 'UNCANCELLATION', 'PRODUCT_CHANGE'].includes(e.type)) {
        await db.rpc('set_plus', { p_user: userId, p_active: true, p_expires: expires });
      } else if (e.type === 'EXPIRATION' || (e.type === 'CANCELLATION' && e.cancel_reason === 'CUSTOMER_SUPPORT')) {
        await db.rpc('set_plus', { p_user: userId, p_active: false, p_expires: expires });
      }
      await db.from('purchases').insert({ user_id: userId, product, store, revenuecat_event_id: e.id, external_id: externalId, status: e.type === 'EXPIRATION' ? 'expired' : 'active' });
    }
    return json({ ok: true });
  } catch (err) {
    // 5xx makes RevenueCat retry.
    return json({ error: String(err) }, 500);
  }
});
