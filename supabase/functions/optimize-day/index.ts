// "Optimize my day": suggests a better order for one day's stops.
// Never changes the plan; the app shows the suggestion and applies it only if
// the user accepts (by rewriting sort_keys).
//
// POST { tripId, day: "YYYY-MM-DD" }
//   -> { currentOrder, suggestedOrder, currentDurationS, suggestedDurationS, savedS, skipped }
// The first and last stops stay fixed. Stops without coordinates are left out
// ("skipped") and stay where they are.
import { handle, HttpError, json, str, uuid } from "../_shared/http.ts";
import { requireTripMember, requireUser } from "../_shared/supabase.ts";
import { directionsLegs, optimizeOrder, type TravelMode } from "../_shared/routing.ts";

Deno.serve(handle(async (req, body) => {
  const { client, userId } = await requireUser(req);
  const tripId = uuid(body, "tripId");
  const day = str(body, "day");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new HttpError(400, "day must be YYYY-MM-DD");

  const trip = await requireTripMember(client, tripId);
  if (!trip.pass_active) {
    const { data: ent } = await client.from("user_entitlements").select("plus_active")
      .eq("user_id", userId).maybeSingle();
    if (!ent?.plus_active) {
      throw new HttpError(402, "Optimize my day comes with a Trip Pass", "trip_pass_required");
    }
  }

  const { data: items, error } = await client
    .from("plan_items")
    .select("id, title, lat, lng, sort_key")
    .eq("trip_id", tripId)
    .eq("day", day)
    .order("sort_key");
  if (error) throw error;

  const located = (items ?? []).filter((i) => typeof i.lat === "number" && typeof i.lng === "number");
  const skipped = (items ?? []).filter((i) => !located.includes(i)).map((i) => i.id);
  if (located.length < 3) throw new HttpError(400, "Add at least 3 places with locations to optimize", "too_few_stops");
  if (located.length > 12) throw new HttpError(400, "Optimize works with up to 12 stops. Split the day first.", "too_many_stops");

  const mode = trip.travel_mode as TravelMode;
  const points = located.map((i) => ({ lat: i.lat as number, lng: i.lng as number }));
  const [current, optimized] = await Promise.all([directionsLegs(mode, points), optimizeOrder(mode, points)]);

  const suggestedOrder = optimized.order.map((idx) => located[idx].id);
  const savedS = Math.max(0, current.durationS - optimized.durationS);
  return json({
    currentOrder: located.map((i) => i.id),
    suggestedOrder,
    currentDurationS: current.durationS,
    suggestedDurationS: optimized.durationS,
    savedS,
    // Only suggest a change worth making (2+ minutes and a different order).
    worthIt: savedS >= 120 && suggestedOrder.some((id, i) => id !== located[i].id),
    skipped,
  });
}));
