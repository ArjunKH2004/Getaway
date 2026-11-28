// Expo Push Service (delivers through FCM and APNs).
// https://docs.expo.dev/push-notifications/sending-notifications/
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound?: "default" | null;
  priority?: "default" | "normal" | "high";
  channelId?: string;                 // Android notification channel
  interruptionLevel?: "active" | "critical" | "passive" | "time-sensitive"; // iOS
  ttl?: number;
}

export interface PushResult {
  token: string;
  ok: boolean;
  error?: string;
}

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

/** Sends messages in chunks of 100 and removes tokens Expo reports as dead. */
export async function sendPush(admin: SupabaseClient, messages: PushMessage[]): Promise<PushResult[]> {
  const results: PushResult[] = [];
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  const accessToken = Deno.env.get("EXPO_ACCESS_TOKEN"); // optional "enhanced push security"
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    try {
      const res = await fetch(EXPO_PUSH_URL, { method: "POST", headers, body: JSON.stringify(chunk) });
      const payload = await res.json().catch(() => ({}));
      const tickets: Array<{ status: string; message?: string; details?: { error?: string } }> =
        Array.isArray(payload?.data) ? payload.data : [];
      chunk.forEach((m, idx) => {
        const t = tickets[idx];
        if (res.ok && t?.status === "ok") {
          results.push({ token: m.to, ok: true });
        } else {
          results.push({ token: m.to, ok: false, error: t?.details?.error ?? t?.message ?? `HTTP ${res.status}` });
        }
      });
    } catch (err) {
      chunk.forEach((m) => results.push({ token: m.to, ok: false, error: String(err) }));
    }
  }

  const dead = results.filter((r) => r.error === "DeviceNotRegistered").map((r) => r.token);
  if (dead.length) await admin.from("push_tokens").delete().in("token", dead);
  return results;
}

/** Push tokens for a set of users, as { userId: [tokens] }. */
export async function tokensFor(admin: SupabaseClient, userIds: string[]): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (userIds.length === 0) return map;
  const { data, error } = await admin.from("push_tokens").select("user_id, token").in("user_id", userIds);
  if (error) throw error;
  for (const row of data ?? []) {
    map.set(row.user_id, [...(map.get(row.user_id) ?? []), row.token]);
  }
  return map;
}
