// Web Trip Pass: create a Razorpay order. Price is set on the server (TRIP_PASS_PRICE_PAISE), never by the client.
// POST { tripId } -> { orderId, amount, currency, keyId } ; GET -> { amount, currency, label } (price only)
import { corsHeaders, json } from '../_shared/cors.ts';
import { userClient } from '../_shared/supabase.ts';

const KEY_ID = Deno.env.get('RAZORPAY_KEY_ID') ?? '';
const KEY_SECRET = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';
const PRICE = Number(Deno.env.get('TRIP_PASS_PRICE_PAISE') ?? 19900);
const label = `₹${(PRICE / 100).toFixed(PRICE % 100 ? 2 : 0)}`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method === 'GET') return json({ amount: PRICE, currency: 'INR', label });
  const sb = userClient(req);
  const { data: me } = await sb.auth.getUser();
  if (!me.user) return json({ error: 'Sign in first' }, 401);
  const body = await req.json().catch(() => null);
  const { data: trip } = await sb.from('trips').select('id, pass_active').eq('id', body?.tripId).maybeSingle(); // RLS: members only
  if (!trip) return json({ error: 'Not found' }, 404);
  if (trip.pass_active) return json({ error: 'This trip already has a Trip Pass' }, 409);
  if (!KEY_ID || !KEY_SECRET) return json({ error: 'Payments aren’t set up yet' }, 503);
  const r = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { Authorization: `Basic ${btoa(`${KEY_ID}:${KEY_SECRET}`)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: PRICE, currency: 'INR', receipt: `tp_${trip.id.slice(0, 30)}`, notes: { trip_id: trip.id, user_id: me.user.id, product: 'trip_pass' } }),
  });
  const order = await r.json();
  if (!r.ok) return json({ error: 'Couldn’t start the payment' }, 502);
  return json({ orderId: order.id, amount: PRICE, currency: 'INR', keyId: KEY_ID, label });
});
