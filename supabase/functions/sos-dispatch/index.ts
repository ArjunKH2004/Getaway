// SOS delivery: high-priority pushes to every other member of the trip, receipts per member, and a
// Realtime broadcast for open apps. Idempotent (dispatched_at). Called by the sender's app as soon as
// its alert reaches the server, and by a 1-minute cron (service role, no body) as a backstop.
import { corsHeaders, json } from '../_shared/cors.ts';
import { getReceipts, sendPush, forgetDeadTokens, type PushMessage } from '../_shared/push.ts';
import { adminClient, userClient } from '../_shared/supabase.ts';

const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

async function dispatch(alertId: string) {
  const db = adminClient();
  const { data: alert } = await db.from('sos_alerts').select('*').eq('id', alertId).maybeSingle();
  if (!alert || alert.dispatched_at) return { alertId, skipped: true };
  const [{ data: sender }, { data: trip }] = await Promise.all([
    db.from('profiles').select('display_name').eq('id', alert.user_id).maybeSingle(),
    db.from('trips').select('name').eq('id', alert.trip_id).maybeSingle(),
  ]);
  const { error: rpcError } = await db.rpc('create_sos_receipts', { p_alert: alert.id });
  if (rpcError) throw new Error(`receipts: ${rpcError.message}`); // don't mark dispatched; the cron retries
  const { data: receipts } = await db.from('sos_receipts').select('id, user_id').eq('alert_id', alert.id);
  const recipients = (receipts ?? []).map((r) => r.user_id);
  const { data: tokens } = await db.from('push_tokens').select('user_id, token').in('user_id', recipients.length ? recipients : ['00000000-0000-0000-0000-000000000000']);

  const name = sender?.display_name || 'Someone';
  const title = alert.is_test ? `Test alert from ${name}` : `SOS from ${name}`;
  const parts = [alert.message, trip?.name, alert.battery != null ? `Battery ${Math.round(alert.battery * 100)}%` : null].filter(Boolean);
  const messages: PushMessage[] = (tokens ?? []).map((t) => ({
    to: t.token,
    title,
    body: parts.join(' · ') || 'Tap to see where they are',
    data: { type: 'sos', alert_id: alert.id, trip_id: alert.trip_id, screen: `sos/${alert.id}` },
    sound: alert.is_test ? null : 'default',
    priority: 'high',
    channelId: alert.is_test ? 'default' : 'sos',
    interruptionLevel: alert.is_test ? 'active' : 'time-sensitive',
    ttl: 3600,
  }));
  const owners = (tokens ?? []).map((t) => t.user_id);
  const tickets = await sendPush(messages);
  await forgetDeadTokens(db, tickets.map((t, i) => (t.details?.error === 'DeviceNotRegistered' ? messages[i]!.to : null)).filter((x): x is string => !!x));

  await db.from('sos_alerts').update({ dispatched_at: new Date().toISOString() }).eq('id', alert.id);

  // Live in-app alert for anyone with the trip open.
  await fetch(`${Deno.env.get('SUPABASE_URL')}/realtime/v1/api/broadcast`, {
    method: 'POST',
    headers: { apikey: SERVICE!, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ topic: `trip:${alert.trip_id}:sos`, event: 'sos', private: true, payload: { alert_id: alert.id } }] }),
  }).catch(() => undefined);

  // Push receipts confirm delivery to Apple/Google; record delivered_at for those members.
  const ticketIds = tickets.map((t) => t.id).filter((x): x is string => !!x);
  if (ticketIds.length) {
    await new Promise((r) => setTimeout(r, 4000));
    const rec = await getReceipts(ticketIds).catch(() => ({}));
    const delivered = new Set<string>();
    tickets.forEach((t, i) => {
      if (t.id && (rec as Record<string, { status: string }>)[t.id]?.status === 'ok') delivered.add(owners[i]!);
    });
    if (delivered.size) {
      await db.from('sos_receipts').update({ delivered_at: new Date().toISOString() }).eq('alert_id', alert.id).in('user_id', [...delivered]).is('delivered_at', null);
    }
  }
  return { alertId, recipients: recipients.length, pushes: messages.length };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const auth = req.headers.get('Authorization') ?? '';
  const body = await req.json().catch(() => ({}));

  if (auth === `Bearer ${SERVICE}`) {
    // Cron backstop: anything not yet dispatched from the last hour.
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { data } = await adminClient().from('sos_alerts').select('id').is('dispatched_at', null).gte('created_at', since).limit(50);
    const results = [];
    for (const a of data ?? []) results.push(await dispatch(a.id).catch((e) => ({ alertId: a.id, error: String(e) })));
    return json({ results });
  }

  // A member asking to dispatch an alert on their trip (normally the sender, right after upload).
  const sb = userClient(req);
  const { data: me } = await sb.auth.getUser();
  if (!me.user) return json({ error: 'Sign in first' }, 401);
  const { data: visible } = await sb.from('sos_alerts').select('id').eq('id', body?.alertId).maybeSingle(); // RLS: members only
  if (!visible) return json({ error: 'Not found yet' }, 404);
  try {
    return json(await dispatch(visible.id));
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
