// Travel time between consecutive stops, cached in public.travel_times.
//
// POST { tripId, stops: [{ lat, lng }, ...], mode? }
//   -> { legs: [{ durationS, distanceM, cached }] }   (stops.length - 1 legs)
import { handle, HttpError, json, uuid } from "../_shared/http.ts";
import { adminClient, requireTripMember, requireUser } from "../_shared/supabase.ts";
import { cacheKey, directionsLegs, isPoint, type Point, type TravelMode } from "../_shared/routing.ts";

const CACHE_DAYS = 30;

Deno.serve(handle(async (req, body) => {
  const { client } = await requireUser(req);
  const tripId = uuid(body, "tripId");
  const trip = await requireTripMember(client, tripId);
  const mode = (body.mode ?? trip.travel_mode) as TravelMode;
  if (!["driving", "walking", "cycling"].includes(mode)) throw new HttpError(400, "Unknown mode");

  const stops = body.stops;
  if (!Array.isArray(stops) || stops.length < 2 || stops.length > 25 || !stops.every(isPoint)) {
    throw new HttpError(400, "stops must be 2 to 25 { lat, lng } points");
  }
  const points = stops as Point[];
  const keys = points.slice(1).map((p, i) => cacheKey(mode, points[i], p));

  const admin = adminClient();
  const { data: cached, error } = await admin
    .from("travel_times")
    .select("cache_key, duration_s, distance_m")
    .in("cache_key", keys)
    .gte("fetched_at", new Date(Date.now() - CACHE_DAYS * 864e5).toISOString());
  if (error) throw error;
  const hit = new Map((cached ?? []).map((r) => [r.cache_key, r]));

  if (keys.every((k) => hit.has(k))) {
    return json({
      legs: keys.map((k) => ({ durationS: hit.get(k)!.duration_s, distanceM: hit.get(k)!.distance_m, cached: true })),
    });
  }

  const route = await directionsLegs(mode, points);
  await admin.from("travel_times").upsert(
    route.legs.map((l, i) => ({
      cache_key: keys[i], mode, duration_s: l.durationS, distance_m: l.distanceM,
      fetched_at: new Date().toISOString(),
    })),
    { onConflict: "cache_key" },
  );
  return json({ legs: route.legs.map((l) => ({ ...l, cached: false })) });
}));
