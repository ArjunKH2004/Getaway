// RevenueCat webhook: records purchases and grants Trip Pass / Plus.
// https://www.revenuecat.com/docs/integrations/webhooks
//
// Set the webhook's Authorization header in RevenueCat to the same value as the
// REVENUECAT_WEBHOOK_AUTH secret. The app sets RevenueCat's appUserID to the
// Supabase user id, and before buying a Trip Pass sets the subscriber attribute
// "trip_pass_trip_id" to the trip being unlocked.
//
// Product ids are matched by substring: "trip_pass" for the pass, "plus" for
// the subscription (configure TRIP_PASS_MATCH / PLUS_MATCH to override).
import { env, handle, HttpError, json, safeEqual } from "../_shared/http.ts";
import { adminClient } from "../_shared/supabase.ts";

const ACTIVE = new Set([
  "INITIAL_PURCHASE", "NON_RENEWING_PURCHASE", "RENEWAL", "UNCANCELLATION",
  "PRODUCT_CHANGE", "SUBSCRIPTION_EXTENDED", "REFUND_REVERSED",
]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(handle(async (req, body) => {
  const auth = req.headers.get("Authorization") ?? "";
  if (!safeEqual(auth, env("REVENUECAT_WEBHOOK_AUTH"))) throw new HttpError(401, "Unauthorized");

  const event = body.event as Record<string, any> | undefined;
  if (!event?.id || !event?.type) throw new HttpError(400, "Missing event");
  if (event.type === "TEST") return json({ ok: true, test: true });

  const productId = String(event.product_id ?? "");
  const tripPassMatch = Deno.env.get("TRIP_PASS_MATCH") ?? "trip_pass";
  const plusMatch = Deno.env.get("PLUS_MATCH") ?? "plus";
  const product = productId.includes(tripPassMatch)
    ? "trip_pass"
    : productId.includes(plusMatch)
    ? (productId.includes("year") || productId.includes("annual") ? "plus_yearly" : "plus_monthly")
    : null;
  if (!product) return json({ ok: true, ignored: `unknown product ${productId}` });

  const userId = UUID.test(String(event.app_user_id)) ? String(event.app_user_id) : null;
  const tripAttr = event.subscriber_attributes?.trip_pass_trip_id?.value;
  const tripId = product === "trip_pass" && UUID.test(String(tripAttr)) ? String(tripAttr) : null;

  let status: "active" | "refunded" | "expired" | "cancelled";
  if (ACTIVE.has(event.type)) status = "active";
  else if (event.type === "EXPIRATION") status = "expired";
  else if (event.type === "CANCELLATION" && event.cancel_reason === "CUSTOMER_SUPPORT") status = "refunded";
  else if (event.type === "CANCELLATION") status = product === "trip_pass" ? "refunded" : "cancelled";
  else return json({ ok: true, ignored: event.type });

  const store = event.store === "APP_STORE" ? "app_store"
    : event.store === "PLAY_STORE" ? "play_store"
    : event.store === "PROMOTIONAL" ? "promo" : "other";
  const expiresAt = event.expiration_at_ms ? new Date(Number(event.expiration_at_ms)).toISOString() : null;

  const admin = adminClient();

  // Only a member of the trip can unlock it; record anything else as cancelled.
  if (product === "trip_pass" && tripId && status === "active") {
    const { data: member } = await admin.from("trip_members").select("id")
      .eq("trip_id", tripId).eq("user_id", userId ?? "").maybeSingle();
    if (!member) status = "cancelled";
  }

  const { error: insErr } = await admin.from("purchases").upsert({
    event_id: String(event.id),
    user_id: userId,
    trip_id: tripId,
    product,
    store,
    store_transaction_id: event.transaction_id ?? null,
    status,
    expires_at: expiresAt,
    raw: body,
  }, { onConflict: "event_id", ignoreDuplicates: true });
  if (insErr) throw insErr;

  if (product === "trip_pass" && tripId) {
    // Refunds/cancellations apply to the original transaction.
    if (status !== "active" && event.transaction_id) {
      await admin.from("purchases").update({ status })
        .eq("trip_id", tripId).eq("store_transaction_id", event.transaction_id).eq("product", "trip_pass");
    }
    const { count, error: cErr } = await admin.from("purchases").select("id", { count: "exact", head: true })
      .eq("trip_id", tripId).eq("product", "trip_pass").eq("status", "active");
    if (cErr) throw cErr;
    const active = (count ?? 0) > 0;
    const { error } = await admin.from("trips")
      .update({ pass_active: active, member_limit: active ? 30 : 15 }).eq("id", tripId);
    if (error) throw error;
  }

  if (product !== "trip_pass" && userId) {
    const isActive = status === "active" && (!expiresAt || new Date(expiresAt) > new Date());
    const { error } = await admin.from("user_entitlements").upsert(
      { user_id: userId, plus_active: isActive, plus_expires_at: expiresAt },
      { onConflict: "user_id" },
    );
    if (error) throw error;
  }

  return json({ ok: true });
}));
