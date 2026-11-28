// Place search (autocomplete) through openrouteservice geocoding (Pelias,
// OpenStreetMap data). Free API key, no card. The key stays on the server.
//
// POST { input, lat?, lng?, countryCode? }
//   -> { suggestions: [{ placeId, name, secondary, lat, lng }] }
// Results already include coordinates, so no second "details" call is needed.
// Results are biased to India by default (countryCode "IN"); pass
// countryCode: "" to search worldwide. Attribution "© OpenStreetMap
// contributors" must be shown wherever these results appear.
import { env, handle, HttpError, json, str } from "../_shared/http.ts";
import { HEIGIT_BASE } from "../_shared/routing.ts";
import { requireUser } from "../_shared/supabase.ts";

Deno.serve(handle(async (req, body) => {
  await requireUser(req);
  const input = str(body, "input", { max: 200 });
  if (input.length < 2) return json({ suggestions: [] });

  const params = new URLSearchParams({ text: input, size: "8", lang: "en" });
  const country = typeof body.countryCode === "string" ? body.countryCode : "IN";
  if (country) params.set("boundary.country", country);
  if (typeof body.lat === "number" && typeof body.lng === "number") {
    params.set("focus.point.lat", String(body.lat));
    params.set("focus.point.lon", String(body.lng));
  }

  const res = await fetch(`${HEIGIT_BASE}/pelias/v1/autocomplete?${params}`, {
    headers: { Authorization: env("ORS_API_KEY"), Accept: "application/json" },
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 429) throw new HttpError(503, "Search is busy. Try again in a minute.", "places_quota");
  if (!res.ok) throw new HttpError(502, data?.error ?? "Place search failed", "places_failed");

  const suggestions = ((data.features ?? []) as Array<any>)
    .filter((f) => Array.isArray(f?.geometry?.coordinates))
    .map((f) => {
      const p = f.properties ?? {};
      const name: string = p.name ?? p.label ?? "";
      const label: string = p.label ?? name;
      const secondary = label.startsWith(name) ? label.slice(name.length).replace(/^,\s*/, "") : label;
      return {
        placeId: p.gid ?? p.id ?? null,
        name,
        secondary,
        lat: f.geometry.coordinates[1],
        lng: f.geometry.coordinates[0],
      };
    });
  return json({ suggestions });
}));
