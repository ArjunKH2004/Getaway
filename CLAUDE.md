
## Product in one paragraph
One organizer creates a trip in a Travel Group; members join from a link (in the app or on the web, with no install needed). The group adds ideas, votes, turns agreed ideas into a day-by-day plan, shares to-dos, logs expenses, and settles up by opening their own UPI app. During the trip, members can choose to share live location, see the group on a map, and send an SOS alert to the group. After the trip, they add memories and get a recap. It must work offline.

## Mobile first
Getaway is a **mobile-first app**. Design and build every screen for phones first (360–430 pt wide, one hand, thumb-reachable primary actions near the bottom). The web build exists only for the join link and light participation (view plan, vote, add expenses, settle up) by members who haven't installed the app; don't design desktop layouts beyond a centered phone-width column.

## Design references
The founder's own designs are in `docs/design/`: `logo.*` and one or more finished screens (`screen-*.png`). **These override the generic tokens and style notes below wherever they differ.** Before building any UI:
1. Study the reference screen(s): typography (font family, sizes, weights), spacing, corner radii, card style, icon style, button shapes, navigation pattern and tone of copy.
2. Update `src/ui/tokens.ts` and the base components to match them, and write what you extracted in `docs/DECISIONS.md`.
3. Build new screens so they look like they belong next to the reference screen. Use the logo on the Welcome screen, app icon and splash (export icon/splash assets with the right sizes for iOS and Android).

## Tech stack (do not substitute without asking)
- **Expo (React Native), latest stable SDK** (SDK 58 at time of writing), **New Architecture**, **Expo Router**, **TypeScript strict**. One codebase for iOS, Android and web.
- **Development builds only** (`expo-dev-client` + EAS). Do NOT rely on Expo Go: background location, PowerSync's SQLite, push and @rnmapbox/maps don't work there.
- **Supabase**: Postgres, Auth (Google, Apple, email + password with verification), Storage, Realtime (Broadcast), Edge Functions (Deno). Migrations in `supabase/migrations`, run locally with the Supabase CLI.
- **PowerSync** (`@powersync/react-native` + op-sqlite) for offline-first sync with Supabase. The app reads and writes the local SQLite database; PowerSync uploads changes through a connector.
- **@rnmapbox/maps** for maps and offline packs. **Mapbox Optimization API v1** for "Optimize my day" (max 12 coordinates). **Mapbox Directions/Matrix** for travel times. **Google Places Autocomplete** (session tokens) for place search, called through an Edge Function so the API key stays on the server.
- **expo-location** + **expo-task-manager** for background location, **expo-battery** for battery level.
- **expo-notifications** with the Expo Push Service.
- **RevenueCat** (`react-native-purchases`) for the Trip Pass and Plus; entitlements written to Supabase only by a webhook Edge Function.
- **Sentry** (`@sentry/react-native`) and **PostHog** (`posthog-react-native`).
- UI: plain React Native components with a small design system in `src/ui` (no heavy UI kit). Lists with `@shopify/flash-list`. Drag-and-drop reorder with `react-native-reanimated` + `react-native-gesture-handler` (or `react-native-reorderable-list`). Forms with `react-hook-form` + `zod`. Dates with `date-fns`.
- Tests: Vitest or Jest for pure logic, pgTAP or SQL tests for RLS, Maestro for end-to-end mobile flows.

## Repository layout
```
app/                    # Expo Router routes
  (auth)/               # welcome, sign-in, sign-up
  (app)/                # signed-in app
    index.tsx           # Account Home
    group/[groupId]/    # Travel Group Home
    trip/[tripId]/      # Getaway Home with Plan / Map / More tabs
  join/[code].tsx       # works on web AND native
src/
  ui/                   # design system: tokens, Button, Card, Sheet, Text, Badge, EmptyState
  features/<feature>/   # components, hooks, logic per feature
  db/                   # PowerSync schema, connector, queries
  lib/                  # supabase client, money, fractional index, upi, analytics
  tasks/                # background tasks (location) defined at MODULE SCOPE
supabase/
  migrations/
  functions/            # edge functions
  tests/                # RLS tests
docs/PRODUCT.md, docs/DECISIONS.md
```

## Non-negotiable rules
1. **Security**
   - Row-level security ON for every table. Membership checks through `security definer` helper functions (`is_trip_member(trip_id)`, `is_trip_organizer(trip_id)`, `is_group_member(group_id)`) to avoid recursive policies. Never write `using (true)`.
   - Never ship the service-role key in the app.
   - Write RLS tests proving a non-member can't read or write any trip data.
2. **Offline-first**
   - All reads and writes go through the local PowerSync database, never straight to Supabase from screens (except auth, storage uploads and edge functions).
   - IDs are UUIDs generated on the client.
   - Every queued write shows **pending / synced / failed** in the UI; failed writes can be retried or discarded, and a rejected upload must not retry forever.
3. **Money**
   - Store as **integer paise** (`amount_paise bigint`) with a `currency` column. Never floats.
   - Splits must add up exactly; assign rounding remainders deterministically.
   - Balances and debt simplification are pure functions in `src/lib/money.ts` with unit tests, and are recomputed on the server for anything authoritative.
4. **Ordering**: plan items and to-dos use fractional-index `sort_key` strings (e.g. the `fractional-indexing` package) so offline moves don't conflict.
5. **UPI**
   - Settle-up ONLY opens the user's own UPI app with `upi://pay?pa=&pn=&am=&tn=&cu=INR` (URL-encode every value).
   - Never hold, pool or move money, and never create UPI collect requests.
   - Provide QR, copy-UPI-ID and mark-as-paid fallbacks. After returning from the UPI app, ask "Did the payment go through?"
6. **Live location**
   - Off by default; each user enables it only for themselves, for one active trip, with an end time; it stops automatically when the trip ends.
   - Show a persistent "Sharing location" indicator and an Android foreground-service notification.
   - Show an **in-app prominent disclosure** that says "location" and "when the app is closed" BEFORE the system permission prompt.
   - Throttle: about 30 s while moving, 2–5 min while still; use `deferredUpdatesInterval`/`deferredUpdatesDistance`.
   - Send pings over **Supabase Realtime Broadcast** on channel `trip:{id}:loc` AND upsert `last_locations`. Do NOT stream location through Postgres Changes or Presence.
   - `TaskManager.defineTask` must be at module scope in `src/tasks/location.ts`, imported from the root layout.
   - The app must still work when the user grants only "While Using".
7. **SOS**
   - Press-and-hold 3 s with a cancel countdown.
   - On release: write an `sos_alerts` row (local first), then an Edge Function sends high-priority pushes (iOS `interruptionLevel: time-sensitive`) to all trip members and records `sos_receipts`.
   - Status shows Queued → Sending → Delivered to N → Seen by X. **Never show "sent" or "delivered" before the server confirms it.**
   - Offline: offer to open the native SMS composer (`sms:` URL / `expo-sms`) with a prefilled message and coordinates.
   - Always show a "Call 112" button (`tel:112`, user-initiated).
   - Copy must say "Alert your group" and "For emergencies, call 112". Never use the words "emergency service", "rescue", "guaranteed" or "we'll send help".
8. **Privacy (India DPDP)**
   - A separate consent screen per purpose (location sharing, photos, notifications, analytics), each recorded in `consents` with `notice_version`, and each can be withdrawn in Settings as easily as it was given.
   - Age confirmation (18+) at sign-up.
   - Settings has: download my data, delete my account (hard delete through an Edge Function), and a grievance contact.
   - Strip EXIF location from photos before upload unless the user opts in.
   - A scheduled Edge Function deletes `last_locations` and `location_shares` 24 h after a trip ends.
9. **Permissions in context only**: location on first Map/Live Location use, notifications when first useful, photos on first memory. Nothing during onboarding.
10. **Payments**: never trust the client for entitlements. Trip Pass state comes from the RevenueCat webhook → `purchases` → `trips.pass_active`. SOS and live location are NEVER paywalled.
11. **Accessibility and quality**: touch targets ≥ 44 pt; screen-reader labels on every icon button; support dynamic type; dark mode from tokens; no layout breaks on small Android phones (360 dp wide).
12. Don't invent features not in the spec. No in-app chat, no AI itinerary generator, no social feed.

## Design system
Tokens in `src/ui/tokens.ts`:
ink #111111, warmWhite #F7F5F0 (app background), surface #FFFFFF, orange #D96B3A (primary accent: use sparingly, like a destination marker), peach #F3D8CA, sage #7C8B72, paleSage #E3E8DE, dustyBlue #667C8A, paleBlue #DFE7EB, border #DDD9D1, muted #706E69, sosRed #C94A45.
Spacing 4/8/12/16/24/32; radius 12 for cards, 999 for pills; generous whitespace; clear hierarchy; editorial, warm, minimal. Use the system font or Inter. No gradients, heavy shadows or gamification. Copy is short and human: "What's next?", "Optimize my day", "Build your plan".
Every list needs an empty state that says what to do next. Every async state needs loading, error and offline variants.

## How to work
- Work milestone by milestone, in order. At the start of each milestone, write a short plan in `docs/DECISIONS.md`; at the end, list what was built, what was tested and what's left.
- After each milestone: `npx tsc --noEmit`, lint, unit tests, RLS tests and the Maestro flow for that milestone must pass. Fix failures before moving on.
- Check current library docs before using an API you're unsure about; prefer what the docs say over memory. Avoid deprecated APIs: the old architecture, `expo-av` for new code, Firebase Dynamic Links, `react-native-quick-sqlite`.
- Keep secrets in `.env` (never committed) and EAS secrets; provide `.env.example`.
- Seed script with a demo group ("The Usual Suspects", 4 members) and two trips (Goa 27 Sep–1 Oct, Munnar 18–21 Dec) for local testing.
- When you finish a milestone, stop and summarize: what works, how to test it on a device, known issues.
