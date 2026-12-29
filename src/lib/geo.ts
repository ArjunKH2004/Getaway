/** Geo helpers: distance, bounding boxes, offline tile estimates and best stop order. Pure, tested. */

export interface LatLng {
  lat: number;
  lng: number;
}

const R = 6371008.8; // metres
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type TravelMode = 'driving' | 'walking' | 'cycling';
/** Rough door-to-door speeds for estimates when the routing API isn't available (m/s, incl. detour factor). */
const SPEED: Record<TravelMode, number> = { driving: 7.5, walking: 1.2, cycling: 3.6 };
const DETOUR = 1.35;

export function estimateSeconds(a: LatLng, b: LatLng, mode: TravelMode): number {
  return Math.round((haversineMeters(a, b) * DETOUR) / SPEED[mode]);
}

export function formatDuration(seconds: number): string {
  const m = Math.max(1, Math.round(seconds / 60));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  return `${(meters / 1000).toFixed(meters < 10_000 ? 1 : 0)} km`;
}

/** [[west, south], [east, north]] padded by `padKm`. */
export type BBox = [[number, number], [number, number]];
export function bboxOf(points: LatLng[], padKm = 2): BBox | null {
  if (points.length === 0) return null;
  let s = 90, n = -90, w = 180, e = -180;
  for (const p of points) {
    s = Math.min(s, p.lat);
    n = Math.max(n, p.lat);
    w = Math.min(w, p.lng);
    e = Math.max(e, p.lng);
  }
  const dLat = padKm / 111.32;
  const midLat = (s + n) / 2;
  const dLng = padKm / (111.32 * Math.max(0.1, Math.cos(rad(midLat))));
  return [
    [Math.max(-180, w - dLng), Math.max(-85, s - dLat)],
    [Math.min(180, e + dLng), Math.min(85, n + dLat)],
  ];
}

function lng2tile(lng: number, z: number) {
  return Math.floor(((lng + 180) / 360) * 2 ** z);
}
function lat2tile(lat: number, z: number) {
  const r = rad(lat);
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
}

/** Number of map tiles a pack needs (for the size estimate shown before downloading). */
export function tileCount(b: BBox, minZoom: number, maxZoom: number): number {
  let total = 0;
  for (let z = minZoom; z <= maxZoom; z++) {
    const x = Math.abs(lng2tile(b[1][0], z) - lng2tile(b[0][0], z)) + 1;
    const y = Math.abs(lat2tile(b[0][1], z) - lat2tile(b[1][1], z)) + 1;
    total += x * y;
  }
  return total;
}

/** Average vector tile ≈ 25 KB (Mapbox Streets); used only for an estimate. */
export const estimateMegabytes = (tiles: number) => Math.max(1, Math.round((tiles * 25) / 1024));

/**
 * Best order to visit stops, given a cost matrix. Exact (Held–Karp) for up to 12 stops.
 * The first stop stays first (where the day starts, usually the stay); the end is free.
 */
export function bestOrder(cost: number[][]): number[] {
  const n = cost.length;
  if (n <= 2) return [...Array(n).keys()];
  if (n > 12) throw new Error('Too many stops');
  const FULL = 1 << n;
  const dp = new Float64Array(FULL * n).fill(Infinity);
  const parent = new Int8Array(FULL * n).fill(-1);
  dp[(1 << 0) * n + 0] = 0;
  for (let mask = 1; mask < FULL; mask++) {
    if (!(mask & 1)) continue;
    for (let last = 0; last < n; last++) {
      const cur = dp[mask * n + last]!;
      if (cur === Infinity || !(mask & (1 << last))) continue;
      for (let next = 1; next < n; next++) {
        if (mask & (1 << next)) continue;
        const nm = mask | (1 << next);
        const v = cur + cost[last]![next]!;
        if (v < dp[nm * n + next]!) {
          dp[nm * n + next] = v;
          parent[nm * n + next] = last;
        }
      }
    }
  }
  let best = Infinity;
  let end = 0;
  for (let last = 0; last < n; last++) {
    const v = dp[(FULL - 1) * n + last]!;
    if (v < best) {
      best = v;
      end = last;
    }
  }
  const order: number[] = [];
  let mask = FULL - 1;
  let cur = end;
  while (cur !== -1) {
    order.push(cur);
    const p = parent[mask * n + cur]!;
    mask &= ~(1 << cur);
    cur = p;
  }
  return order.reverse();
}

export function routeCost(order: number[], cost: number[][]): number {
  let t = 0;
  for (let i = 1; i < order.length; i++) t += cost[order[i - 1]!]![order[i]!]!;
  return t;
}

/** Plain-language reason for a suggested reorder. */
export function optimizeReason(savedSeconds: number, original: number[], suggested: number[]): string {
  const moved = original.filter((v, i) => suggested[i] !== v).length;
  if (savedSeconds < 300) return 'Your order is already close to the quickest.';
  return `Your day has unnecessary backtracking: this order saves ${formatDuration(savedSeconds)}${moved ? ` by moving ${moved} stops` : ''}.`;
}
