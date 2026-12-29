# Decisions

## Design extracted from founder references (pre-Milestone 0)

Sources: `docs/design/logo-*.svg`, `docs/design/screen-account-home.webp` (786×1704 ≈ 393 pt wide @2x).
Per CLAUDE.md, these override the generic tokens where they differ.

### Logo
- Mark: two-stroke "A" (mountain ridge) + small orange sun dot. Wordmark: lowercase "getaway" + orange full stop.
- Variants: `logo-mark-light.svg` (ink on warm white), `logo-mark-dark.svg` (warm white on black),
  `logo-wordmark-light.svg`, `logo-wordmark-dark.svg`. Tiles have radius 30 on a 145 box (≈ 21%).
- Logo orange is **#CB6541** and logo warm white is **#F7F4F0** (spec says #D96B3A / #F7F5F0).

### Reference screen (Account Home)
- Background sampled ≈ #F2EFE7 (warm white); cards #FFFFFF with 1 px border ≈ #D4D4D4; divider ≈ #B8B4AC.
- Primary button sampled ≈ #D3693B — full width, radius ≈ 12, ~56 pt tall, white bold label,
  leading "plus in circle" outline icon. Orange used only for the main CTA (matches "destination marker" rule).
- Header: small wordmark top-left, round avatar top-right, large bold greeting ("Good Evening Arjun!", ~28–30 pt),
  then a regular subtitle (~18 pt).
- Trip card: radius ≈ 12, padding ≈ 20, text column left (destination ~26 pt medium, group name ~20 pt,
  dates ~18 pt, status line "Planning • 4 people" ~15 pt), destination photo on the right ~45% of width
  fading into white with a horizontal gradient. **This photo fade is an intentional exception to "no gradients".**
- Typography: geometric grotesk with single-storey "a" and tight tracking. Font file not supplied —
  **open question for founder: which font?** Until answered, use Inter (spec fallback).
- No bottom tab bar on Account Home.

### Token decisions
- `orange` = #CB6541 (brand, from logo) — confirm with founder vs #D96B3A / sampled #D3693B.
- `warmWhite` = #F7F4F0 (from logo).
- Other tokens as in spec section 14.

### Open questions for the founder
1. Font family for headings and body.
2. The screen repeats "Here are your present getaways" twice — is the lower section meant to be "Past getaways"?
3. Spec says Account Home shows Travel Groups + active + recent trips; the screen shows trips only
   (group name on each card). Assumed: follow the screen, with groups reachable from each card / a later section.
4. Destination photos: source for trip card images (Google Places photos via the edge function, or a placeholder set)?

---

## Milestone 0: Foundation

**Plan:** Expo SDK 58 app (Router, TS strict, dev client), Supabase schema + RLS + SQL tests,
PowerSync schema/connector/sync streams, `src/ui` design system, money + ordering libs with tests, seed.

**Decisions**
- **Every table has a client-generated `id uuid` primary key** (PowerSync requires one `id`).
  Natural keys are unique constraints. Rows with a natural key (votes, expense shares,
  last_locations, sos_receipts, push tokens) use **deterministic uuidv5 ids**
  (`src/lib/uuid.ts` `ids.*` = SQL `public.natural_id()`, test-pinned) so two devices writing the
  same logical row upsert instead of colliding.
- **UPI ID and phone live in `profile_contacts`**, visible only to people who share a *trip*
  (spec: "private to trip members"). `profiles` (name, avatar) is visible to group/trip co-members.
- **`user_settings`** table added for notification preferences (spec 9.11) — one row per user.
- **Trip stage is computed** from dates + `stage_override` (`src/features/trips/stage.ts` mirrors
  SQL `public.trip_stage()`); not stored, so it never goes stale.
- **Idea "agreed" is computed** from votes by one function (`src/features/ideas/agreement.ts`);
  `ideas.status` stores only organizer decisions (agreed/rejected). "Planned" = a plan item links it.
- **Column-level rules via triggers**: members may reorder/move anyone's plan items and tick
  to-dos, but only the author/organizer edits content; only organizers approve ideas; settlement
  state machine (payer marks paid, receiver confirms); SOS alerts can only be resolved;
  `trips.pass_active` / `profiles.plus_active` can only be written by the server.
- `public.is_service()` = service-role JWT or a direct DB session with no JWT claims
  (migrations, cron). API requests always carry claims, so clients can never satisfy it.
- **Joining goes through `accept_invite()`** (security definer). A *trip* invite makes the person a
  trip guest (not a group member); a *group* invite adds them to the group. 18+ is enforced there.
- **Authoritative balances** in SQL `trip_balances()`; expenses whose shares don't sum exactly are
  excluded and listed by `trip_expense_problems()`. Settlements count once marked *paid*.
- **Failed uploads**: the connector records fatal (4xx-class Postgres/PostgREST) errors in a local
  `sync_failures` table and completes the transaction — never retries forever. UI shows
  *Not saved · Retry*; retry re-applies the change locally; discard drops it (server copy wins).
  Pending = row id present in `ps_crud`.
- **Web uses the PowerSync Web SDK** (same queries as native) via `src/db/powersync.ts` /
  `powersync.native.ts` platform files and a Metro resolver; worker files copied to `public/`.
- **Web output is `single` (SPA)** so nothing renders PowerSync on a server; hosts rewrite to index.html.
- **Local RLS tests run on plain Postgres** (`supabase/tests/run.sh`) with a tiny Supabase auth shim,
  so they run in CI without Docker. They also run fine against `supabase start`.
- **Supabase Auth now signs JWTs with ES256**; PowerSync verifies via `jwks_uri`.
- Icons: `lucide-react-native` (outline, matches the reference's plus-in-circle).
- **Colors**: logo orange `#CB6541` and warm white `#F7F4F0` (founder files win over spec hex).

**Built & tested**
- `npm run test:db`: 3 SQL suites — non-member can't select/insert/update/delete any trip data
  (every table), anon gets nothing but `invite_preview`, member/organizer rules, triggers, invites,
  balances. PASS.
- `npm test`: 39 unit tests (exact paise splits incl. ₹1,000 ÷ 3, 4 people × 10 mixed expenses,
  debt simplification, formatting/parsing, fractional ordering, uuidv4/v5 incl. RFC vector and
  SQL parity, UPI URI encoding, trip stage, voting rule). PASS.
- `tsc --noEmit`, `expo lint`: clean. Web export builds.
- Local stack verified: `supabase start` + seed, PowerSync service replicates and serves the
  correct buckets to a signed-in user; web app signs in and renders synced data.

**Not verified here:** native development builds (needs EAS / Xcode / Android SDK and devices).

## Milestone 1: Accounts, groups and the web join link

**Built:** Welcome, sign-up (name/email/password + 18+ + terms, email verification), sign-in,
forgot/reset password, Google/Apple via Supabase OAuth (PKCE), post-OAuth age gate
(`/confirm-age`), "Who do you travel with?" (create group / join with code), invite links
(copy, system share with WhatsApp-friendly text, offline-created links show "works once online"),
`/join/[code]` on web and native (preview via public RPC → sign up/in → join → wait for first
sync → land on the trip), Account Home (matches the reference), Travel Group Home, AASA /
assetlinks templates, `+native-intent` handler, `docs/DEPLOY.md`.

**Decisions**
- Account Home follows the reference (trip cards first), then "Getaways in your groups" (trips
  you can join), "Your travel groups", and "Past getaways" (my reading of the repeated section).
- Trip cards with no photo show a pale-sage panel with the mark; photos come with Milestone 2.
- The `next` return path is remembered by the auth screens (layout params were unreliable at the
  moment the session appears — found by the web join test).
- Join page checks 18+ on the server before joining (local DB may not have synced yet).

**Tested:** `e2e/web/join.mjs` — a new person opens `/join/<code>` on a 360px browser, signs up
and lands inside the trip: **3 s automated**, well under the 60 s target.
`e2e/web/smoke.mjs` — sign in and Account Home with synced data. Maestro flow written
(`e2e/maestro/01-create-invite-join.yaml`), not run (needs a device build).

**Left / known issues:** OAuth needs real Google/Apple credentials to test. Universal/App Links
need the real domain, Team ID and Play signing fingerprint.

## Milestone 2: Trips, ideas, voting and the plan

**Built:** Create a getaway (place search via the `places-search` edge function with session
tokens; offline it falls back to free text; date range calendar or "Dates aren't fixed yet";
auto name; choose who's going). Getaway Home with **Plan · Map · More** tabs, stage-aware
**What's next?** (planning / upcoming / active / completed actions), trip header, join-this-trip
state for group members. Ideas (place / food / activity / link / anything, paste a list, thumbs
up/down with who voted, single agreement rule, organizer approve / not doing / reopen, vote
deadline + reminders, add to plan on a chosen day). Daily plan (days from dates or Unscheduled,
time / place / notes, drag to reorder within and across days, accessible Move to day / up / down,
author-or-organizer edits, sync status per row). To-dos (add, starter suggestions, assign, due
date, tick, drag reorder). People, trip invite, trip settings (name, dates, travel mode, stage
override, archive, leave, delete). Push: contextual prompt → consent → Expo token stored in
`push_tokens`; notification taps open the right screen; server outbox + triggers for member
joined, idea added (debounced), plan changed (debounced 15 min), to-do assigned, vote closing.

**Decisions**
- Place photos are proxied by `place-photo` (public, cached) so the Google key never ships.
  Without a key (local dev) `places-search` serves a small built-in list of destinations.
- Notifications are queued in a server-only `notification_outbox` by triggers and delivered by
  `push-send` (Database Webhook on insert + 1-minute cron backstop). Pasting 10 ideas sends one
  notification; plan edits collapse to one per 15 minutes; pure reorders inside a day don't notify.
- Creating a trip writes trip + organizer + chosen members in **one** local transaction, so they
  upload in order (the organizer row must exist before adding others under RLS).
- Plan / to-do lists render all rows (plans are short) so offline reading and screen readers see
  every day.
- Idea cards carry `testID="idea:<title>"` for tests.

**Tested**
- `npm run test:db`: + notification triggers (actor never notified, debounce, assignee, vote
  reminders only for non-voters). PASS (4 suites).
- `npm test`: + plan move maths (within / across days, empty day, Unscheduled, above first header)
  and paste-a-list parsing. 47 tests PASS.
- `e2e/web/m2-collab.mjs` (two browser users on the local stack): add idea → other user sees it
  and votes → organizer approves → add to Day 2 → other user sees the plan change → one user
  goes **offline**, adds a to-do (shows *Pending*), the other adds one meanwhile → reconnect →
  both to-dos on both sides, no pending left. PASS.
- Maestro flow `e2e/maestro/02-idea-vote-plan.yaml` written, not run (needs a device build).

**Left / known issues:** Travel times between stops come with Milestone 4. Drag-and-drop was
verified through the reorder maths and the accessible move actions; the gesture itself needs a
device run. Push delivery needs `EXPO_ACCESS_TOKEN`, an EAS project id and a device.

## Milestone 3: Expenses and UPI settle-up

**Built:** Add / edit / delete expenses (amount, currency, what for, payer, participants; split
equally, by exact amounts or by shares with live "₹X left to assign"; day; receipt photo from
camera or library, compressed and re-encoded so EXIF/GPS is dropped, uploaded through an offline
queue). Expenses list by day with totals and sync status; per person "You paid / Your share /
You owe / You're owed" per currency; simplified payments ("3 payments settle everything").
Settle up: Android opens `upi://pay?…` in the payer's own UPI app; iOS / web / no-UPI-app show a
QR of the same URI with Copy UPI ID / Copy amount; afterwards "Did the payment go through?"
(Yes → paid, No → cancelled, Not sure → stays open and is asked again on the expenses screen).
The receiver confirms Received / Not received. "I paid in cash" (payer) and "Got it in cash"
(receiver, confirmed at once). "Remind" sends the payer a push with your UPI ID. Profile: UPI ID
(format-checked, visible only to trip co-members) and optional phone (for SMS SOS later).

**Decisions**
- A settlement row is created as `initiated` *before* opening the UPI app, so a payment is never
  lost if the app is killed while the user is in their UPI app.
- Balances count a settlement once the payer says it's paid (`paid` or `confirmed`), matching the
  server's `trip_balances()`; confirmation is the receiver's acknowledgement.
- "Remind" is a server RPC (`remind_payment`) that checks the person really owes you, rate-limits
  to once per 12 hours per pair, and queues a push. It's never a UPI collect request.
- UPI is INR-only; other currencies are tracked and settled by "cash / another way".
- Upload queue (`upload_queue`, local-only): files are copied into app storage, uploaded to
  `<bucket>/<trip>/<user>/<file>` when online (Wi-Fi-only option for memories), then the owning
  row's column is set to the path. Up to 8 automatic attempts, then manual retry. On web uploads
  happen straight away (blob URLs don't survive a reload).
- Image prep uses `expo-image-manipulator` (longer side ≤ 2048 px, never upscaled, JPEG).
- Expense + shares are written in one local transaction; share ids are deterministic.

**Tested**
- `npm run test:db` + `50_money_test.sql` (expense / settlement notifications, remind rules). PASS.
- `npm test`: money library incl. the 4-person, 10-expense scenario. PASS.
- `e2e/web/m3-settle.mjs` on seeded Goa: Sneha sees "You owe ₹8,445.95" and "3 payments settle
  everything" → Settle up → QR + copy (web path) → "Yes, it went through" → all square; Arjun gets
  "Sneha says they paid you" → Received; Rahul splits ₹1,000 three ways (₹333.34 / 333.33 / 333.33);
  exact split shows "₹200 left to assign". Server `trip_balances()` matched the app and summed to 0.
- Maestro `e2e/maestro/03-settle-upi.yaml` written for the Android UPI hand-off; **not run** —
  testing with GPay, PhonePe, Paytm and BHIM needs a real Android phone.

## Milestone 4: Map, travel times and Optimize my day

**Built:** Map tab (native: Mapbox map with places colour-coded by day and numbered; tap a place →
details + "Open in Google Maps"; web: a list of places with the same links). Travel time between
consecutive plan stops ("~12 min drive"), fetched by the `travel-times` edge function (Mapbox
Matrix, cached server-side in `travel_times` and on the device in `travel_cache` so they show
offline). Travel mode per trip (car/cab/scooter, walking, cycling). **Optimize my day** for days
with 3–12 stops (>12: "split the day"): `optimize-day` edge function (Mapbox Optimization v1,
start fixed, end free) returns a suggested order; the sheet shows before/after, time saved and a
plain reason; *Use this order / Edit it myself / Keep my order*. Nothing changes without consent.
Offline map packs (native): "Around your stay" (free) or "Whole trip area" (Trip Pass), zoom 10–16,
size estimate, progress, delete.

**Decisions**
- Without a Mapbox token the app shows the list fallback and the edge functions fall back to
  distance estimates (shown with "~") and an exact solver (Held–Karp, ≤12 stops) — the same tested
  code (`src/lib/geo.ts`) is imported by the edge functions.
- Trip Pass is checked **on the server** in `optimize-day` (402 `trip_pass_required`); the app shows
  the paywall. Full-area offline packs are gated in the app (packs are a client-side feature).
- "Two-wheeler" uses the driving profile (Mapbox's cycling profile underestimates scooter speed).

**Tested:** `geo.test.ts` (distance, bbox, tile/size estimate, optimal order on a 10-stop day,
matches brute force on random instances, reason text). Web Map tab renders. **Not verified here:**
the native Mapbox map, offline packs in airplane mode and real Mapbox routing — they need a device
build and a Mapbox token (`e2e/maestro/04-map-offline.yaml` written).

## Milestone 5: Live location

**Built:** Map tab → "Share my location with the group" → prominent disclosure (what, with whom,
until when, continues when the app is closed, how to stop) → duration (end of today / until the
trip ends / 1, 3, 8 hours; never past the trip's end) → foreground permission → background
permission only for "until the trip ends" (Android explanation of "Allow all the time"). Location
consent recorded. Background task (`src/tasks/location.ts`, module scope, imported by the root
layout) with balanced accuracy, ~30 s / 50 m, deferred updates, Android foreground-service
notification. Each update: battery, moving/stopped, throttled (30 s moving, 3 min still), sent by
Realtime **Broadcast** on private `trip:{id}:loc` and upserted into `last_locations`. If only
"While Using" is granted, a foreground watcher shares while the app is open. Auto-stop at the end
time, when the trip ends (checked every minute and in the task), and on sign-out. Members on the
map: avatar, name, battery, "updated 2 min ago", moving/stopped, grey after 10 minutes. Persistent
"You're sharing your location · Stop" bar on every screen. Daily `purge-locations` deletes positions
and shares 24 h after the trip ends. `docs/STORE.md`: background-location declaration + demo script.

**Decisions**
- Realtime Authorization: RLS policies on `realtime.messages` allow only members of the trip in the
  topic to send/receive. Verified: an outsider's broadcast is dropped; members' arrive.
- The background task sends pings through the Realtime **REST** broadcast endpoint (no socket needed
  while the app is closed) and writes `last_locations` through the local DB (queued if offline).
- Stopping a share deletes my `last_locations` row (only the latest position is ever stored).
- Known limitation: a *member* could put another member's id in a broadcast payload. Broadcast is
  only a live hint; the authoritative position is `last_locations`, which RLS restricts to the owner.

**Tested:** `policy.test.ts` (throttle, moving detection, end times in IST incl. capping at trip
end, freshness labels). `60_location_retention_test.sql` (purge after 24 h, withdraw consent).
`e2e/web/m5-live.mjs`: viewer sees "64% · moving · 3 min ago" from the synced table, then a live
ping updates it to "41% · stopped · just now"; outsider pings are rejected. **Not verified here:**
the 2-hour background run on 3 phones, battery drain and Android 14 behaviour (needs devices;
`e2e/maestro/05-live-location.yaml` written).

## Milestone 6: SOS

**Built:** SOS on Plan and Map during an active trip. Press and hold 3 s (fill animation, haptics;
releasing early cancels) → 5 s "Sending alert to your group… Cancel" window with quick messages
(Need help / I'm lost / Medical). The alert row is written locally first (GPS fix with a 6 s cap,
battery, message). `sos-dispatch` sends high-priority pushes (Android "SOS alerts" channel with
sound; iOS time-sensitive), creates one receipt per other member, records delivery from Expo push
receipts, broadcasts on `trip:{id}:sos`, and sets `dispatched_at`. Sender status: *Not sent yet: no
connection* → *Sending…* → *Sent to your group* → *Delivered to N of M* → *Seen by …* (+ "… is on
the way"). Big **Call 112** (`tel:112`, never automatic) and **Send by SMS** (own SIM, prefilled
name, coordinates, maps link, battery) to members who shared a phone. Recipient: who, where (map +
distance from me), battery, time, message; Navigate (Google Maps), Call, "I'm on my way" (notifies the
sender), Mark resolved (sender or organizer). First-use explainer with the exact wording rules, and
a clearly labelled **test alert** that only goes to your own phone. While the app is open, an
incoming SOS opens itself once and records delivery.

**Decisions**
- "Delivered" = Apple/Google accepted the push (Expo receipt) **or** the recipient's own device
  recorded it (sync or push) — recipients may set `delivered_at` once on their own receipt only.
- Dispatch is triggered by the sender's app as soon as the row is uploaded (retries with backoff),
  plus a 1-minute cron backstop for alerts whose sender went offline right after queuing. If receipts
  can't be created the alert is *not* marked dispatched, so the status never overstates.
- Copy lives in `src/features/sos/copy.ts`; a unit test scans `app/` and `src/` for the banned
  phrases (it caught "not an emergency service" in the Terms draft, now reworded).
- **Fixed while testing:** a banner appearing mid-hold (going offline) cancelled the hold → larger
  press-retention area; web online state now comes from the browser's own events; web builds no
  longer lazy-load route code, so a loaded page (including SOS) keeps working offline.

**Tested**
- `70_sos_test.sql` (receipts incl. test alerts, delivery once, on-my-way / resolved notifications).
- `sos.test.ts` (status never claims "sent" before dispatch; delivered → seen → on the way; SMS text;
  banned wording across the codebase).
- `e2e/web/m6-sos.mjs` (two browsers + `sos-dispatch` run with Deno against the local stack):
  explainer on first press; a short press does nothing; Cancel stops it; hold → alert screen with
  honest status and Call 112 → dispatch → the other member's app opens "Priya needs help / I'm lost"
  → sender sees "Seen by Arjun" then "Arjun is on the way" → resolved; offline alert shows *Not sent
  yet*, SMS and 112, then moves to *Sending…* when back online. All PASS.
- **Not verified here:** real push delivery and the "reaches 3 devices within 10 s" target — needs
  devices, an EAS project id and `EXPO_ACCESS_TOKEN` (`e2e/maestro/06-sos.yaml` written).

## Milestone 7: Memories, recap and trip completion

**Built:** Memories (multi-select photos, re-encoded to ≤2048 px JPEG so EXIF incl. GPS is dropped;
a memory row is written immediately and the photo goes through the offline upload queue with
progress/failed states and retry; Wi-Fi-only option; notes; grid by day; owners delete their own,
organizers any; free plan 100 photos per trip, Trip Pass unlimited). Completed trips show *Settle
up / Add memories / See recap*. Recap card (dates, destination, top photos, places and activities,
optional total spent, members) rendered with `react-native-view-shot` at story size 1080×1920 and
shared via the system sheet (web: downloaded). Archived trips stay readable from Account Home.

**Decisions**
- `memories.keep_location` exists but photos are always re-encoded without metadata; a "keep the
  photo's place" opt-in can set `place_name` later. Location is never kept by default.
- Photos are private: shown through short-lived signed URLs, cached in memory for 50 minutes.
- The recap video (Trip Pass) is **not built** — it needs a video rendering pipeline; the paywall
  copy lists it, so either build it or remove it from the pass before launch.

**Tested:** `e2e/web/m7-memories.mjs`: completed Goa trip shows the three actions; a 2400×1600
photo is added, uploaded to `memories/<trip>/<user>/<id>.jpg` and displayed from a signed URL;
the recap downloads as a 1080×1920 PNG. PASS. Native share sheet and camera roll picking need a device.

## Milestone 8: Trip Pass, Plus and paywall

**Built:** RevenueCat (`react-native-purchases`): `trip_pass` (consumable) and `plus_monthly` /
`plus_yearly`; prices shown from the store (never hard-coded). Before a pass purchase the app sets
the subscriber attribute `trip_id`; the `revenuecat-webhook` edge function (Authorization header
check, idempotent by event id) writes `purchases` and recomputes `trips.pass_active`; refunds
(`CANCELLATION` of a one-off purchase) revoke it; Plus sets `profiles.plus_active` / expiry
(`EXPIRATION`, refunds switch it off; `expire_plus()` is a safety net for missed events). Web:
Razorpay Checkout — `razorpay-order` creates the order with the **server's** price
(`TRIP_PASS_PRICE_PAISE`, default ₹199) and trip/buyer in the order notes; `razorpay-verify`
checks the HMAC signature and the order's paid status and buyer, then grants the pass. Paywall
sheet ("Unlock for everyone on this trip: ₹…") on Optimize my day, full offline maps and photos
beyond 100, with "Add Trip Pass as a shared expense" (prefilled expense). SOS and live location
are never gated.

**Decisions**
- The app reads entitlements only from the synced database; purchase success just waits for sync.
- One pass purchase per trip is enough; `razorpay-order` refuses if the trip already has one.
- Restore purchases / manage subscription live in Settings (Milestone 9).

**Tested:** `80_payments_test.sql` (pass on/off from purchases, clients can't call the grant
functions or insert purchases, Plus expiry). `razorpay.test.ts` (signature vector, tamper,
wrong secret, constant-time compare). `e2e/web/m8-pass.mjs` with the webhook run by Deno: wrong
secret → 401; purchase event → another member's open app unlocks in **0.2 s**; duplicate event
acknowledged without changes; refund → locked again. PASS. **Not verified:** real store sandbox
purchases (need App Store / Play products + RevenueCat keys) and live Razorpay test mode.

## Milestone 9: Privacy, settings, polish and store readiness

**Built:** Settings: profile + UPI ID + phone; notifications per type (SOS can be turned off only
after a warning; stored in `user_settings.notification_prefs`, honoured by `push-send`); privacy
and permissions (consent per purpose with withdraw: location → stops all sharing and deletes my
position; photos; notifications → removes this device's push token; analytics toggle); active
shares with Stop; **Download my data** (`export-data`: JSON of everything about me, with 7-day links
to my photos and receipts); **Delete my account** (type DELETE → `delete-account`: organized trips and
groups pass to the longest-standing member or are deleted if empty, my files are removed, the auth
user is deleted and all rows cascade); Getaway Plus, restore purchases, manage subscription; Terms,
Privacy Policy and grievance officer (mailto). Photo consent screen before the first photo or
receipt. Terms are asked again when the notice version changes. Analytics events per the spec list
(no location or personal data in events), only after consent. `docs/STORE.md`: privacy label, Play
data safety answers, background-location declaration, purpose strings, review notes. README.

**Decisions / deviations**
- Data export is a JSON file with photo/receipt links rather than a zip (no zip pipeline in the
  edge runtime); links expire in 7 days.
- Deleting an account also deletes expenses the person *paid* (rows reference them); expenses they
  only *created* move to the payer. Other members' balances change accordingly — worth a product call.
- Not built: deleting accounts inactive for 3 years (needs a scheduled job + 48 h notice email) and
  the "nominee" right — both listed in the spec's retention section.

**Tested:** `90_account_deletion_test.sql` (hand-over, solo trip deleted, all personal rows gone).
`export-data` / `delete-account` run with Deno against the local stack: export returned all sections;
delete without confirmation refused; delete handed the shared trip and group to Rahul, removed the
solo trip and the auth user. Dark mode + 360 px width: Home, Plan, Expenses, Settings, Privacy — no
horizontal overflow, no unlabelled buttons. **Not done here:** the full Maestro run
(`e2e/maestro/09-full-run.yaml` written), cold-start timing on a mid-range Android phone.

---

## Pre-launch testing checklist (spec Part B) — status

| Check | Status |
|---|---|
| Two people (+ browser) plan the same trip; one offline merges cleanly | ✅ web, two browsers (`m2-collab`); ⏳ phones |
| Non-member can't read any trip data (RLS tests) | ✅ `npm run test:db` (9 suites) |
| Awkward splits (₹1,000 ÷ 3) add up to the paisa | ✅ unit + `m3-settle` + server `trip_balances()` |
| UPI hand-off with GPay, PhonePe, Paytm, BHIM; fallbacks | ✅ QR / copy fallback on web; ⏳ Android phone with the four apps |
| Live location 2 h in background (Android 14+, iOS), stops by itself | ✅ logic + viewer (`m5-live`); ⏳ devices |
| SOS online reaches all members within 10 s; offline queued + SMS + 112 | ✅ web two-browser flow incl. offline (`m6-sos`); ⏳ real push on devices |
| Offline maps work in airplane mode | ⏳ device + Mapbox token |
| Join link opens the app when installed, web page when not | ✅ web join in ~2 s (`join`); ⏳ Universal/App Links need the real domain |
| Delete account removes everything incl. photos and locations | ✅ SQL test + `delete-account` run |
| No screen says "emergency service", "rescue" or "guaranteed" | ✅ codebase-wide unit test |

Run all browser flows from a clean seed: `e2e/web/run-all.sh` (see header for prerequisites).


## Font: Mona Sans, widened (founder's choice)

- Typeface is **Mona Sans at width 125 (Expanded)**, the widest cut of the variable font.
  React Native can't drive variable-font axes reliably, so `scripts/build-fonts.py` makes static
  instances (400/500/600/700) from the official variable font (Google Fonts).
- Mona Sans is SIL OFL 1.1 with Reserved Font Name "Mona": the generated instances are modified
  versions, so they are named **Getaway Wide** (`assets/fonts/GetawayWide-*.ttf`, licence and notes
  in `assets/fonts/`). File name = PostScript name, as Expo needs for iOS and Android.
- The type scale went down one step (display 27, title 23, body 15) because the wide letters take
  about 20% more room. Checked at 360 px on Welcome, Home, Plan, Ideas, To-dos, Expenses, New expense
  and Settings: no overflow.
- Inter (and `@expo-google-fonts/inter`) is removed.

## Design refinement pass (after Milestone 9)

Method: [Unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (CC BY 4.0) in polish
mode, because the founder's brand already exists; Anthropic's `frontend-design` skill for
restraint and copy; Vercel's `react-native-skills` rules for implementation checks; Ponytail
(smallest change: tokens first, no new components); and an Elephant-Goldfish-style fresh-context
review of the clickable prototype, whose findings carried over here.

Direction
- Product: a group of friends plans one trip, splits its costs over UPI and keeps each other safe.
- Character: warm, exact, a bit sunny.
- World: hill-station mornings, ridgelines, the sun over the hills from the logo.
- Moments: the trip card art and the settle-up amount.
- Signature: the logo's orange sun dot, used only for "next up" and "you" on the map.

Changes
- Orange split in two. `accent` #B45332 carries text (white on it 5.0:1; on warm white 4.5:1);
  `sun` #CB6541, the logo colour, is for marks with no text. White on #CB6541 is only 3.8:1.
- Dark mode: ink text on the orange (5.8:1) instead of white (3.3:1).
- SOS red #C94A45 → #B8403B, so SOS text on warm white reaches 5.0:1 (was 4.2:1).
- Weights: hierarchy from size. Display 600; title, heading, strong body, buttons, amounts 500.
  Amounts use tabular figures.
- A debt is shown in ink, not SOS red: red stays reserved for safety.
- Map: only "you" wears the sun ring; other members are ink, stale members grey.
- Trip cards without a photo: two ridgelines and the sun, tinted per trip, instead of a faded logo.
- Copy: "Good morning, Arjun" (sentence case, no exclamation mark).
- Expenses: one primary action per screen; "Add expense" is secondary, "Settle up" is primary.

Kept on purpose: the founder's greeting headline and the photo fading into white on trip cards,
the tagline "Go somewhere. Go together.", middle-dot meta lines, and the drag handles on plan
items (drag-to-reorder exists).

## Loading skeletons

`src/ui/Skeleton.tsx`: grey bones in the shape of the screen that is loading, replacing blank
screens, lone spinners and empty states that flashed before data arrived.

- Where: the app shell while the session restores or the first sync runs on a new phone (Account
  Home or Getaway Home shape, by the path being opened), Account Home, Getaway Home (TripGate),
  group home, the join link while the invite is looked up, and the ideas, to-do, expense and
  memories lists (shown instead of the empty state until the first local read returns).
- Hidden for the first 150 ms, so fast local reads never flash bones; real waits show them.
- One shared fade (opacity only, native driver), still when the OS asks to reduce motion.
- Screen readers hear one "Loading your trips" / "Loading the getaway" / … per screen; the bones
  themselves are hidden from them.
- Colour: a `skeleton` token, one step darker than surfaceAlt so bones read on warm white.
- Kept as spinners: in-button work, place search and Optimize my day (actions in progress, not
  screens loading). The SOS alert keeps its "Loading the alert…" text.
- Checked in the browser with sync and invite responses held back 8 s: each skeleton shows, is
  announced, and gives way to the real screen. All e2e flows pass.
