// Place search via Google Places API (New) with session tokens. The API key never leaves the server.
// POST { action: 'autocomplete', input, sessionToken } -> { suggestions: [{ placeId, primary, secondary }] }
// POST { action: 'details', placeId, sessionToken }   -> { place: { placeId, name, address, lat, lng, photoUrl } }
// Without GOOGLE_PLACES_API_KEY (local dev) a small built-in list of destinations is used.
import { corsHeaders, json } from '../_shared/cors.ts';
import { requireUser } from '../_shared/supabase.ts';
import { DEV_PLACES } from './dev-places.ts';

const KEY = Deno.env.get('GOOGLE_PLACES_API_KEY');
const FUNCTIONS_URL = `${Deno.env.get('SUPABASE_URL')}/functions/v1`;

function photoUrl(photoName: string | undefined): string | null {
  return photoName ? `${FUNCTIONS_URL}/place-photo?name=${encodeURIComponent(photoName)}` : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (!(await requireUser(req))) return json({ error: 'Sign in first' }, 401);

  let body: { action?: string; input?: string; placeId?: string; sessionToken?: string; lat?: number; lng?: number };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Bad request' }, 400);
  }

  if (body.action === 'autocomplete') {
    const input = (body.input ?? '').trim().slice(0, 120);
    if (input.length < 2) return json({ suggestions: [] });
    if (!KEY) {
      const q = input.toLowerCase();
      return json({
        suggestions: DEV_PLACES.filter((p) => p.name.toLowerCase().includes(q) || p.address.toLowerCase().includes(q))
          .slice(0, 8)
          .map((p) => ({ placeId: p.placeId, primary: p.name, secondary: p.address })),
      });
    }
    const r = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY },
      body: JSON.stringify({
        input,
        sessionToken: body.sessionToken,
        languageCode: 'en',
        regionCode: 'in',
        ...(typeof body.lat === 'number' && typeof body.lng === 'number'
          ? { locationBias: { circle: { center: { latitude: body.lat, longitude: body.lng }, radius: 50000 } } }
          : {}),
      }),
    });
    if (!r.ok) return json({ error: 'Place search is unavailable right now' }, 502);
    const data = await r.json();
    const suggestions = (data.suggestions ?? [])
      .filter((s: { placePrediction?: unknown }) => s.placePrediction)
      .map((s: { placePrediction: { placeId: string; structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } }; text?: { text: string } } }) => ({
        placeId: s.placePrediction.placeId,
        primary: s.placePrediction.structuredFormat?.mainText?.text ?? s.placePrediction.text?.text ?? '',
        secondary: s.placePrediction.structuredFormat?.secondaryText?.text ?? '',
      }));
    return json({ suggestions });
  }

  if (body.action === 'details') {
    const placeId = (body.placeId ?? '').replace(/[^A-Za-z0-9_-]/g, '');
    if (!placeId) return json({ error: 'Missing place' }, 400);
    if (!KEY) {
      const p = DEV_PLACES.find((x) => x.placeId === placeId);
      return p ? json({ place: { ...p, photoUrl: p.photoUrl ?? null } }) : json({ error: 'Not found' }, 404);
    }
    const url = new URL(`https://places.googleapis.com/v1/places/${placeId}`);
    if (body.sessionToken) url.searchParams.set('sessionToken', body.sessionToken);
    const r = await fetch(url, {
      headers: { 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': 'id,displayName,formattedAddress,location,photos' },
    });
    if (!r.ok) return json({ error: 'Place details are unavailable right now' }, 502);
    const p = await r.json();
    return json({
      place: {
        placeId: p.id,
        name: p.displayName?.text ?? '',
        address: p.formattedAddress ?? '',
        lat: p.location?.latitude ?? null,
        lng: p.location?.longitude ?? null,
        photoUrl: photoUrl(p.photos?.[0]?.name),
      },
    });
  }

  return json({ error: 'Unknown action' }, 400);
});
