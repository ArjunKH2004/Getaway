// Sends an SOS to the trip group. Called by the database (pg_net) right after
// an sos_alerts row is inserted. Records, per recipient, whether the push was
// handed to the push service (pushed_at) or why not (push_error). Delivery and
// "seen" are recorded by the recipients' apps, so the sender never sees
// "delivered" before a device has actually confirmed it.
//
// POST { alert_id }   header x-webhook-secret
import { handle, json, uuid } from "../_shared/http.ts";
import { adminClient, requireWebhookSecret } from "../_shared/supabase.ts";
import { sendPush, tokensFor, type PushMessage } from "../_shared/push.ts";

Deno.serve(handle(async (req, body) => {
  requireWebhookSecret(req);
  const alertId = uuid(body, "alert_id");
  const admin = adminClient();

  const { data: alert, error } = await admin
    .from("sos_alerts")
    .select("id, trip_id, user_id, lat, lng, battery_pct, message, is_test, resolved_at")
    .eq("id", alertId)
    .single();
  if (error) throw error;
  if (alert.resolved_at) return json({ skipped: "resolved" });

  const { data: members, error: mErr } = await admin
    .from("trip_members").select("user_id, display_name").eq("trip_id", alert.trip_id);
  if (mErr) throw mErr;
  const sender = members?.find((m) => m.user_id === alert.user_id);
  const senderName = sender?.display_name || "Someone";

  // A test alert goes only to the sender's own devices.
  const recipients = (members ?? [])
    .map((m) => m.user_id)
    .filter((id) => (alert.is_test ? id === alert.user_id : id !== alert.user_id));

  const tokens = await tokensFor(admin, recipients);
  const parts = [alert.message || "Needs help"];
  if (alert.battery_pct != null) parts.push(`Battery ${alert.battery_pct}%`);
  if (alert.lat == null) parts.push("Location unavailable");
  const title = alert.is_test ? `Test alert from ${senderName}` : `SOS from ${senderName}`;
  const text = `${parts.join(" · ")}. Tap to see where.`;

  const messages: PushMessage[] = [];
  const tokenOwner = new Map<string, string>();
  for (const userId of recipients) {
    for (const token of tokens.get(userId) ?? []) {
      tokenOwner.set(token, userId);
      messages.push({
        to: token,
        title,
        body: text,
        data: { type: "sos", alert_id: alert.id, trip_id: alert.trip_id, is_test: alert.is_test },
        sound: "default",
        priority: "high",
        channelId: "sos",
        interruptionLevel: "time-sensitive",
        ttl: 3600,
      });
    }
  }

  const results = await sendPush(admin, messages);
  const now = new Date().toISOString();
  const rows = recipients.map((userId) => {
    const mine = results.filter((r) => tokenOwner.get(r.token) === userId);
    const ok = mine.some((r) => r.ok);
    return {
      alert_id: alert.id,
      trip_id: alert.trip_id,
      user_id: userId,
      pushed_at: ok ? now : null,
      push_error: ok ? null : mine.length === 0 ? "no_device" : (mine[0].error ?? "push_failed"),
    };
  });
  if (rows.length) {
    const { error: rErr } = await admin.from("sos_receipts").upsert(rows, { onConflict: "alert_id,user_id" });
    if (rErr) throw rErr;
  }

  return json({
    recipients: recipients.length,
    pushed: rows.filter((r) => r.pushed_at).length,
    noDevice: rows.filter((r) => r.push_error === "no_device").length,
  });
}));
