// "Download my data" (DPDP access request): everything Getaway holds about the
// signed-in user, as JSON. Runs as the user, so RLS applies.
//
// POST {}  -> { exported_at, profile, ... }
import { handle, json } from "../_shared/http.ts";
import { requireUser } from "../_shared/supabase.ts";

Deno.serve(handle(async (req) => {
  const { client, userId } = await requireUser(req);
  const q = async (table: string, column: string) => {
    const { data, error } = await client.from(table).select("*").eq(column, userId);
    if (error) throw error;
    return data;
  };

  const [profile, privateProfile, groups, trips, ideas, votes, planItems, expensesPaid, shares,
    settlementsSent, settlementsReceived, locationShares, lastLocations, sos, memories, consents, prefs,
    purchases] = await Promise.all([
    q("profiles", "id"), q("profile_private", "id"), q("group_members", "user_id"), q("trip_members", "user_id"),
    q("ideas", "created_by"), q("votes", "user_id"), q("plan_items", "created_by"), q("expenses", "paid_by"),
    q("expense_shares", "user_id"), q("settlements", "from_user"), q("settlements", "to_user"),
    q("location_shares", "user_id"), q("last_locations", "user_id"), q("sos_alerts", "user_id"),
    q("memories", "user_id"), q("consents", "user_id"), q("notification_prefs", "user_id"), q("purchases", "user_id"),
  ]);

  return json({
    exported_at: new Date().toISOString(),
    user_id: userId,
    profile: profile?.[0] ?? null,
    private_profile: privateProfile?.[0] ?? null,
    group_memberships: groups,
    trip_memberships: trips,
    ideas, votes, plan_items: planItems,
    expenses_paid: expensesPaid, expense_shares: shares,
    settlements: [...(settlementsSent ?? []), ...(settlementsReceived ?? [])],
    location_shares: locationShares, last_locations: lastLocations,
    sos_alerts: sos, memories, consents, notification_prefs: prefs?.[0] ?? null, purchases,
    note: "Photos are listed in memories (photo_path); download them from the app.",
  });
}));
