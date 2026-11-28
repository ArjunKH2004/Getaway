// Run: deno test --allow-env supabase/functions/tests/
import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { cacheKey, directionsLegs, optimizeOrder } from "../_shared/routing.ts";
import { HttpError, safeEqual } from "../_shared/http.ts";

Deno.env.set("ORS_API_KEY", "test-key");

function mockFetch(body: unknown, status = 200) {
  const original = globalThis.fetch;
  const calls: Array<{ url: string; body: any; auth: string | null }> = [];
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(input),
      body: init?.body ? JSON.parse(String(init.body)) : null,
      auth: new Headers(init?.headers).get("Authorization"),
    });
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  }) as typeof fetch;
  return { restore: () => (globalThis.fetch = original), calls };
}

const points = [
  { lat: 10.0, lng: 77.0 }, // 0: start (fixed)
  { lat: 10.3, lng: 77.3 }, // 1
  { lat: 10.1, lng: 77.1 }, // 2
  { lat: 10.4, lng: 77.4 }, // 3: end (fixed)
];

Deno.test("optimizeOrder sends middle stops as VROOM jobs and reads the order back", async () => {
  const m = mockFetch({
    code: 0,
    summary: { duration: 1800.4 },
    unassigned: [],
    routes: [{ steps: [{ type: "start" }, { type: "job", job: 2 }, { type: "job", job: 1 }, { type: "end" }] }],
  });
  try {
    const result = await optimizeOrder("driving", points);
    assertEquals(result.order, [0, 2, 1, 3]);
    assertEquals(result.durationS, 1800);
    assertEquals(m.calls[0].url, "https://api.heigit.org/vroom/v0");
    assertEquals(m.calls[0].auth, "test-key");
    assertEquals(m.calls[0].body.jobs.length, 2);
    assertEquals(m.calls[0].body.vehicles[0].start, [77, 10]);   // [lng, lat]
    assertEquals(m.calls[0].body.vehicles[0].end, [77.4, 10.4]);
    assertEquals(m.calls[0].body.vehicles[0].profile, "driving-car");
  } finally {
    m.restore();
  }
});

Deno.test("optimizeOrder rejects too many stops before calling the service", async () => {
  const many = Array.from({ length: 13 }, (_, i) => ({ lat: 10 + i / 100, lng: 77 }));
  await assertRejects(() => optimizeOrder("driving", many), HttpError, "3 to 12");
});

Deno.test("optimizeOrder reports unreachable stops", async () => {
  const m = mockFetch({ code: 0, summary: { duration: 1 }, unassigned: [{ id: 1 }], routes: [{ steps: [] }] });
  try {
    await assertRejects(() => optimizeOrder("walking", points), HttpError, "couldn't be reached");
  } finally {
    m.restore();
  }
});

Deno.test("directionsLegs returns one leg per segment", async () => {
  const m = mockFetch({
    routes: [{
      summary: { duration: 900.6, distance: 12000.4 },
      segments: [{ duration: 300.2, distance: 4000 }, { duration: 200, distance: 3000 }, { duration: 400.4, distance: 5000.4 }],
    }],
  });
  try {
    const r = await directionsLegs("cycling", points);
    assertEquals(r.legs.length, 3);
    assertEquals(r.legs[0], { durationS: 300, distanceM: 4000 });
    assertEquals(r.durationS, 901);
    assertEquals(m.calls[0].url, "https://api.heigit.org/openrouteservice/v2/directions/cycling-regular");
  } finally {
    m.restore();
  }
});

Deno.test("quota errors become a friendly 503", async () => {
  const m = mockFetch({ error: "Quota exceeded" }, 429);
  try {
    await assertRejects(() => directionsLegs("driving", points), HttpError, "busy");
  } finally {
    m.restore();
  }
});

Deno.test("cacheKey is stable to 5 decimals and direction-aware", () => {
  const a = { lat: 10.0889123, lng: 77.0595456 };
  const b = { lat: 10.0716, lng: 77.2219 };
  assertEquals(cacheKey("driving", a, b), "driving:10.08891,77.05955>10.07160,77.22190");
  assertEquals(cacheKey("driving", a, b) === cacheKey("driving", b, a), false);
});

Deno.test("safeEqual compares secrets exactly", () => {
  assertEquals(safeEqual("s3cret", "s3cret"), true);
  assertEquals(safeEqual("s3cret", "s3creT"), false);
  assertEquals(safeEqual("s3cret", "s3cret!"), false);
});
