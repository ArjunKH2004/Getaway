// "Optimize my day" (Trip Pass). Suggests a better order for 3–12 stops; never reorders anything itself.
// POST { tripId, mode, stops: [{ id, lat, lng }] } -> { order: [ids], originalSeconds, optimizedSeconds, estimated }
// The first stop stays first. Uses the Mapbox Optimization API v1 when MAPBOX_SECRET_TOKEN is set,
// otherwise an exact solver over distance estimates.
import { corsHeaders, json } from '../_shared/cors.ts';
import { userClient } from '../_shared/supabase.ts';
import { bestOrder, estimateSeconds, routeCost, type TravelMode } from '../../../src/lib/geo.ts';

const TOKEN = Deno.env.get('MAPBOX_SECRET_TOKEN') ?? Deno.env.get('MAPBOX_TOKEN');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const sb = userClient(req);
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return json({ error: 'Sign in first' }, 401);

  const body = await req.json().catch(() => null);
  const stops: { id: string; lat: number; lng: number }[] = body?.stops ?? [];
  const mode: TravelMode = ['driving', 'walking', 'cycling'].includes(body?.mode) ? body.mode : 'driving';
  if (stops.length < 3) return json({ error: 'Add at least 3 places to optimize a day' }, 400);
  if (stops.length > 12) return json({ error: 'Too many stops: split the day into two' }, 400);

  // Entitlement: Trip Pass for this trip (or Plus). RLS ensures the caller is a member.
  const { data: trip } = await sb.from('trips').select('id, pass_active').eq('id', body?.tripId).maybeSingle();
  if (!trip) return json({ error: 'Not found' }, 404);
  const { data: profile } = await sb.from('profiles').select('plus_active').eq('id', auth.user.id).maybeSingle();
  if (!trip.pass_active && !profile?.plus_active) return json({ error: 'trip_pass_required' }, 402);

  const original = stops.map((_, i) => i);
  const estimate = () => {
    const cost = stops.map((a) => stops.map((b) => estimateSeconds(a, b, mode)));
    const order = bestOrder(cost);
    return { order, originalSeconds: routeCost(original, cost), optimizedSeconds: routeCost(order, cost), estimated: true };
  };

  let result = estimate();
  if (TOKEN) {
    try {
      const coords = stops.map((s) => `${s.lng},${s.lat}`).join(';');
      const [opt, dir] = await Promise.all([
        fetch(`https://api.mapbox.com/optimized-trips/v1/mapbox/${mode}/${coords}?source=first&destination=any&roundtrip=false&overview=false&access_token=${TOKEN}`).then((r) => r.json()),
        fetch(`https://api.mapbox.com/directions/v5/mapbox/${mode}/${coords}?overview=false&access_token=${TOKEN}`).then((r) => r.json()),
      ]);
      if (opt.code === 'Ok' && dir.code === 'Ok') {
        const order = [...opt.waypoints.keys()].sort((a: number, b: number) => opt.waypoints[a].waypoint_index - opt.waypoints[b].waypoint_index);
        result = { order, originalSeconds: Math.round(dir.routes[0].duration), optimizedSeconds: Math.round(opt.trips[0].duration), estimated: false };
      }
    } catch {
      /* keep the estimate */
    }
  }
  if (result.optimizedSeconds > result.originalSeconds) {
    result = { ...result, order: original, optimizedSeconds: result.originalSeconds };
  }
  return json({ ...result, order: result.order.map((i) => stops[i]!.id) });
});
