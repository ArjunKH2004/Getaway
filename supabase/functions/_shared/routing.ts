// Routing, travel times and route optimization through openrouteservice
// (HeiGIT). Free API key, no card: sign up at https://account.heigit.org
// Endpoints moved from api.openrouteservice.org to api.heigit.org in 2026:
//   directions   https://api.heigit.org/openrouteservice/v2/directions/{profile}
//   optimization https://api.heigit.org/vroom/v0            (VROOM)
//   geocoding    https://api.heigit.org/pelias/v1/...        (see places-search)
// Daily quotas are shown on the HeiGIT account page.
import { env, HttpError } from "./http.ts";

export type TravelMode = "driving" | "walking" | "cycling";
export interface Point { lat: number; lng: number }

export const HEIGIT_BASE = "https://api.heigit.org";

export function profileFor(mode: TravelMode): string {
  return mode === "walking" ? "foot-walking" : mode === "cycling" ? "cycling-regular" : "driving-car";
}

export function cacheKey(mode: TravelMode, a: Point, b: Point): string {
  const r = (n: number) => n.toFixed(5);
  return `${mode}:${r(a.lat)},${r(a.lng)}>${r(b.lat)},${r(b.lng)}`;
}

export function isPoint(v: unknown): v is Point {
  const p = v as Point;
  return !!p && typeof p.lat === "number" && typeof p.lng === "number" &&
    Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
}

const lngLat = (p: Point) => [Number(p.lng.toFixed(6)), Number(p.lat.toFixed(6))];

async function post(path: string, body: unknown) {
  const res = await fetch(`${HEIGIT_BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: env("ORS_API_KEY"),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 429) throw new HttpError(503, "Route service is busy. Try again in a minute.", "routing_quota");
  if (!res.ok) {
    const msg = data?.error?.message ?? data?.error ?? `HTTP ${res.status}`;
    throw new HttpError(502, `Route lookup failed: ${msg}`, "routing_failed");
  }
  return data;
}

/** One directions request through all points (2–25); returns per-leg values. */
export async function directionsLegs(mode: TravelMode, points: Point[]) {
  if (points.length < 2 || points.length > 25) throw new HttpError(400, "Between 2 and 25 stops");
  const data = await post(`/openrouteservice/v2/directions/${profileFor(mode)}`, {
    coordinates: points.map(lngLat),
    instructions: false,
  });
  const route = data?.routes?.[0];
  if (!route) throw new HttpError(502, "Route lookup failed: no route", "routing_failed");
  const segments = (route.segments ?? []) as Array<{ duration?: number; distance?: number }>;
  return {
    durationS: Math.round(route.summary?.duration ?? 0),
    distanceM: Math.round(route.summary?.distance ?? 0),
    legs: segments.map((s) => ({
      durationS: Math.round(s.duration ?? 0),
      distanceM: Math.round(s.distance ?? 0),
    })),
  };
}

/**
 * Best visiting order with the first and last stop fixed (3–12 stops),
 * using VROOM. Returns the order as indexes into `points`.
 */
export async function optimizeOrder(mode: TravelMode, points: Point[]) {
  if (points.length < 3 || points.length > 12) throw new HttpError(400, "Optimize works with 3 to 12 stops");
  const first = points[0];
  const last = points[points.length - 1];
  const middle = points.slice(1, -1);
  const data = await post("/vroom/v0", {
    jobs: middle.map((p, i) => ({ id: i + 1, location: lngLat(p) })),  // job id = index in `points`
    vehicles: [{ id: 1, profile: profileFor(mode), start: lngLat(first), end: lngLat(last) }],
  });
  if (data?.code !== 0 || !data?.routes?.[0]) {
    throw new HttpError(502, `Optimization failed: ${data?.error ?? "no route"}`, "routing_failed");
  }
  if ((data.unassigned ?? []).length) {
    throw new HttpError(502, "Some stops couldn't be reached by road", "routing_failed");
  }
  const steps = data.routes[0].steps as Array<{ type: string; job?: number }>;
  const order = [0, ...steps.filter((s) => s.type === "job").map((s) => s.job as number), points.length - 1];
  return {
    order,
    durationS: Math.round(data.summary?.duration ?? data.routes[0].duration ?? 0),
  };
}
