// Travel time between consecutive plan stops. Mapbox Matrix when MAPBOX_SECRET_TOKEN is set,
// otherwise a distance-based estimate. Results are cached in public.travel_times.
// POST { mode, pairs: [{ from: {lat,lng}, to: {lat,lng} }] } -> { results: [{ seconds, meters, estimated }] }
import { corsHeaders, json } from '../_shared/cors.ts';
import { adminClient, requireUser } from '../_shared/supabase.ts';
import { estimateSeconds, haversineMeters, type LatLng, type TravelMode } from '../../../src/lib/geo.ts';

const TOKEN = Deno.env.get('MAPBOX_SECRET_TOKEN') ?? Deno.env.get('MAPBOX_TOKEN');
const key = (p: LatLng) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
const valid = (p: LatLng) => Number.isFinite(p?.lat) && Number.isFinite(p?.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (!(await requireUser(req))) return json({ error: 'Sign in first' }, 401);
  const body = await req.json().catch(() => null);
  const mode: TravelMode = ['driving', 'walking', 'cycling'].includes(body?.mode) ? body.mode : 'driving';
  const pairs: { from: LatLng; to: LatLng }[] = (body?.pairs ?? []).filter((p: { from: LatLng; to: LatLng }) => valid(p.from) && valid(p.to)).slice(0, 24);
  if (!pairs.length) return json({ results: [] });

  const db = adminClient();
  const { data: cached } = await db
    .from('travel_times')
    .select('from_key, to_key, seconds, meters, estimated')
    .eq('mode', mode)
    .in('from_key', pairs.map((p) => key(p.from)));
  const hit = new Map((cached ?? []).map((c) => [`${c.from_key}|${c.to_key}`, c]));
  const missing = pairs.filter((p) => !hit.has(`${key(p.from)}|${key(p.to)}`));

  if (missing.length) {
    let rows: { from_key: string; to_key: string; mode: string; seconds: number; meters: number; estimated: boolean }[] = [];
    if (TOKEN) {
      const points: LatLng[] = [];
      const idx = (p: LatLng) => {
        const k = key(p);
        let i = points.findIndex((q) => key(q) === k);
        if (i < 0) i = points.push(p) - 1;
        return i;
      };
      const ij = missing.map((p) => [idx(p.from), idx(p.to)] as const);
      if (points.length <= 25) {
        const coords = points.map((p) => `${p.lng},${p.lat}`).join(';');
        const r = await fetch(`https://api.mapbox.com/directions-matrix/v1/mapbox/${mode}/${coords}?annotations=duration,distance&access_token=${TOKEN}`);
        if (r.ok) {
          const m = await r.json();
          rows = missing.map((p, n) => ({
            from_key: key(p.from),
            to_key: key(p.to),
            mode,
            seconds: Math.round(m.durations?.[ij[n]![0]]?.[ij[n]![1]] ?? estimateSeconds(p.from, p.to, mode)),
            meters: Math.round(m.distances?.[ij[n]![0]]?.[ij[n]![1]] ?? haversineMeters(p.from, p.to)),
            estimated: m.durations?.[ij[n]![0]]?.[ij[n]![1]] == null,
          }));
        }
      }
    }
    if (!rows.length) {
      rows = missing.map((p) => ({ from_key: key(p.from), to_key: key(p.to), mode, seconds: estimateSeconds(p.from, p.to, mode), meters: Math.round(haversineMeters(p.from, p.to)), estimated: true }));
    }
    // Only cache real routing results; estimates are cheap to recompute.
    const real = rows.filter((r) => !r.estimated);
    if (real.length) await db.from('travel_times').upsert(real, { onConflict: 'from_key,to_key,mode' });
    for (const r of rows) hit.set(`${r.from_key}|${r.to_key}`, r);
  }

  return json({
    results: pairs.map((p) => {
      const r = hit.get(`${key(p.from)}|${key(p.to)}`)!;
      return { seconds: r.seconds, meters: r.meters, estimated: r.estimated };
    }),
  });
});
