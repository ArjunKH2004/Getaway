// Web Trip Pass: verify the Razorpay signature, then grant the pass from the order's own notes.
// POST { orderId, paymentId, signature } -> { ok }
import { corsHeaders, json } from '../_shared/cors.ts';
import { grantTripPass } from '../_shared/payments.ts';
import { adminClient, requireUser } from '../_shared/supabase.ts';
import { verifyPaymentSignature } from '../../../src/lib/razorpay.ts';

const KEY_ID = Deno.env.get('RAZORPAY_KEY_ID') ?? '';
const KEY_SECRET = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const user = await requireUser(req);
  if (!user) return json({ error: 'Sign in first' }, 401);
  const b = await req.json().catch(() => null);
  if (!b?.orderId || !b?.paymentId || !b?.signature) return json({ error: 'Bad request' }, 400);
  if (!(await verifyPaymentSignature({ orderId: b.orderId, paymentId: b.paymentId, signature: b.signature, secret: KEY_SECRET }))) {
    return json({ error: 'Payment couldn’t be verified' }, 400);
  }
  // Trust the order's notes (set by our server), not the client, for trip and buyer.
  const r = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(b.orderId)}`, {
    headers: { Authorization: `Basic ${btoa(`${KEY_ID}:${KEY_SECRET}`)}` },
  });
  const order = await r.json();
  const paid = order.status === 'paid' || (Number(order.amount_paid) >= Number(order.amount) && Number(order.amount) > 0);
  if (!r.ok || !paid) return json({ error: 'Payment not completed' }, 400);
  if (order.notes?.user_id !== user.id) return json({ error: 'This payment belongs to someone else' }, 403);
  await grantTripPass(adminClient(), { tripId: order.notes.trip_id, userId: user.id, store: 'razorpay', eventId: `rzp_${b.paymentId}`, externalId: b.paymentId });
  return json({ ok: true });
});
