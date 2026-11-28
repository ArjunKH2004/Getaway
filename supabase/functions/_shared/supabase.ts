// Supabase clients for edge functions.
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are injected by
// the Supabase edge runtime. If your project only has the newer
// publishable/secret keys, set those values under these names as secrets.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { env, HttpError, safeEqual } from "./http.ts";

/** Service-role client: bypasses RLS. Use only after checking permissions. */
export function adminClient(): SupabaseClient {
  return createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Client that acts as the calling user, so RLS applies. */
export function userClient(req: Request): SupabaseClient {
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) throw new HttpError(401, "Sign in required", "unauthenticated");
  return createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Returns the signed-in user's id, or throws 401. */
export async function requireUser(req: Request): Promise<{ userId: string; client: SupabaseClient }> {
  const client = userClient(req);
  const token = req.headers.get("Authorization")!.slice("Bearer ".length);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "Sign in required", "unauthenticated");
  return { userId: data.user.id, client };
}

/** For functions called by the database (pg_net) with x-webhook-secret. */
export function requireWebhookSecret(req: Request): void {
  const got = req.headers.get("x-webhook-secret") ?? "";
  if (!safeEqual(got, env("EDGE_WEBHOOK_SECRET"))) throw new HttpError(401, "Unauthorized");
}

/** Throws 403 unless the user is a member of the trip (checked with RLS). */
// trip_members is only readable by the trip's own members (RLS), so seeing any
// row proves membership. (trips rows are also visible to group members.)
export async function requireTripMember(client: SupabaseClient, tripId: string) {
  const { data: members, error: mErr } = await client
    .from("trip_members").select("id").eq("trip_id", tripId).limit(1);
  if (mErr) throw mErr;
  if (!members?.length) throw new HttpError(403, "You're not on this trip", "not_trip_member");

  const { data, error } = await client
    .from("trips")
    .select("id, name, travel_mode, pass_active, timezone, start_date, end_date")
    .eq("id", tripId)
    .single();
  if (error) throw error;
  return data as {
    id: string; name: string; travel_mode: "driving" | "walking" | "cycling"; pass_active: boolean;
    timezone: string; start_date: string | null; end_date: string | null;
  };
}
