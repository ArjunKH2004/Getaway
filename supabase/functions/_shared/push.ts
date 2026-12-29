// Expo Push Service delivery shared by push-send, vote-reminders and sos-dispatch.
import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound?: 'default' | null;
  priority?: 'default' | 'normal' | 'high';
  channelId?: string;
  interruptionLevel?: 'active' | 'critical' | 'passive' | 'time-sensitive';
  ttl?: number;
}

export interface PushTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

function headers(): HeadersInit {
  const h: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
  const token = Deno.env.get('EXPO_ACCESS_TOKEN');
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

/** Sends in chunks of 100 (Expo's limit). Returns one ticket per message, in order. */
export async function sendPush(messages: PushMessage[]): Promise<PushTicket[]> {
  const tickets: PushTicket[] = [];
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    try {
      const r = await fetch(EXPO_PUSH_URL, { method: 'POST', headers: headers(), body: JSON.stringify(chunk) });
      const json = await r.json();
      if (Array.isArray(json.data)) tickets.push(...json.data);
      else tickets.push(...chunk.map(() => ({ status: 'error' as const, message: JSON.stringify(json.errors ?? json) })));
    } catch (e) {
      tickets.push(...chunk.map(() => ({ status: 'error' as const, message: String(e) })));
    }
  }
  return tickets;
}

export async function getReceipts(ids: string[]): Promise<Record<string, PushTicket>> {
  if (ids.length === 0) return {};
  const r = await fetch(EXPO_RECEIPTS_URL, { method: 'POST', headers: headers(), body: JSON.stringify({ ids }) });
  const json = await r.json();
  return json.data ?? {};
}

export async function forgetDeadTokens(db: SupabaseClient, tokens: string[]) {
  if (tokens.length) await db.from('push_tokens').delete().in('token', tokens);
}

/** Notification types the user switched off (user_settings.notification_prefs: { type: false }). */
export function isMuted(prefs: Record<string, unknown> | null | undefined, type: string): boolean {
  return !!prefs && prefs[type] === false;
}

/** Deliver unsent rows from notification_outbox. */
export async function drainOutbox(db: SupabaseClient, limit = 500): Promise<{ sent: number; skipped: number }> {
  const { data: rows, error } = await db
    .from('notification_outbox')
    .select('id, user_id, type, title, body, data, attempts')
    .is('sent_at', null)
    .lt('attempts', 5)
    .order('created_at')
    .limit(limit);
  if (error || !rows?.length) return { sent: 0, skipped: 0 };

  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const [{ data: tokens }, { data: settings }] = await Promise.all([
    db.from('push_tokens').select('user_id, token').in('user_id', userIds),
    db.from('user_settings').select('id, notification_prefs').in('id', userIds),
  ]);
  const prefs = new Map((settings ?? []).map((s) => [s.id, s.notification_prefs]));
  const byUser = new Map<string, string[]>();
  for (const t of tokens ?? []) byUser.set(t.user_id, [...(byUser.get(t.user_id) ?? []), t.token]);

  const messages: PushMessage[] = [];
  const owners: string[] = [];
  let skipped = 0;
  for (const row of rows) {
    if (isMuted(prefs.get(row.user_id), row.type)) {
      skipped++;
      continue;
    }
    for (const to of byUser.get(row.user_id) ?? []) {
      messages.push({ to, title: row.title, body: row.body, data: row.data, sound: 'default', channelId: 'default' });
      owners.push(row.id);
    }
  }
  const tickets = await sendPush(messages);
  const dead = tickets
    .map((t, i) => (t.details?.error === 'DeviceNotRegistered' ? messages[i]!.to : null))
    .filter((x): x is string => !!x);
  await forgetDeadTokens(db, dead);

  const now = new Date().toISOString();
  await db.from('notification_outbox').update({ sent_at: now }).in('id', rows.map((r) => r.id));
  return { sent: messages.length, skipped };
}
