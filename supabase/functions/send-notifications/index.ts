// Delivers queued rows from public.notification_outbox as push notifications.
// Called by the database after new rows are queued, and every 2 minutes by
// pg_cron for retries. Respects each user's notification_prefs.
//
// POST {}   header x-webhook-secret
import { handle, json } from "../_shared/http.ts";
import { adminClient, requireWebhookSecret } from "../_shared/supabase.ts";
import { sendPush, tokensFor, type PushMessage } from "../_shared/push.ts";

Deno.serve(handle(async (req) => {
  requireWebhookSecret(req);
  const admin = adminClient();

  const { data: rows, error } = await admin.rpc("claim_notifications", { p_limit: 200 });
  if (error) throw error;
  const batch = (rows ?? []) as Array<{
    id: string; type: string; recipient_ids: string[]; title: string; body: string; data: Record<string, unknown>;
  }>;
  if (batch.length === 0) return json({ sent: 0 });

  const userIds = [...new Set(batch.flatMap((r) => r.recipient_ids))];
  const [tokens, prefsRes] = await Promise.all([
    tokensFor(admin, userIds),
    admin.from("notification_prefs").select("user_id, prefs").in("user_id", userIds),
  ]);
  if (prefsRes.error) throw prefsRes.error;
  const prefs = new Map((prefsRes.data ?? []).map((p) => [p.user_id, p.prefs as Record<string, boolean>]));

  let sent = 0;
  for (const row of batch) {
    const messages: PushMessage[] = [];
    for (const userId of row.recipient_ids) {
      if (prefs.get(userId)?.[row.type] === false) continue; // turned off by the user
      for (const token of tokens.get(userId) ?? []) {
        messages.push({ to: token, title: row.title, body: row.body, data: row.data, sound: "default" });
      }
    }
    const results = await sendPush(admin, messages);
    const failures = results.filter((r) => !r.ok && r.error !== "DeviceNotRegistered");
    // Treat the row as done when nobody needed a push or at least one push went out.
    const done = messages.length === 0 || results.some((r) => r.ok) || failures.length === 0;
    await admin.from("notification_outbox").update(
      done ? { sent_at: new Date().toISOString(), last_error: null } : { last_error: failures[0]?.error ?? "push_failed" },
    ).eq("id", row.id);
    if (done) sent++;
  }
  return json({ sent, claimed: batch.length });
}));
