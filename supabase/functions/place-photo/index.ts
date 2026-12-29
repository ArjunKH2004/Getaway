// Redirects to a Google Places photo without exposing the API key. Public (images can't send auth),
// so it only accepts well-formed photo resource names and is cached hard by the CDN.
const KEY = Deno.env.get('GOOGLE_PLACES_API_KEY');

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const name = url.searchParams.get('name') ?? '';
  if (!KEY || !/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(name)) return new Response('Not found', { status: 404 });
  const w = Math.min(Math.max(Number(url.searchParams.get('w') ?? 800) || 800, 200), 1600);
  const r = await fetch(`https://places.googleapis.com/v1/${name}/media?maxWidthPx=${w}&skipHttpRedirect=true`, {
    headers: { 'X-Goog-Api-Key': KEY },
  });
  if (!r.ok) return new Response('Not found', { status: 404 });
  const { photoUri } = await r.json();
  return new Response(null, { status: 302, headers: { Location: photoUri, 'Cache-Control': 'public, max-age=86400' } });
});
