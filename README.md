# Getaway

**Go somewhere. Go together.** A shared, offline-first trip space for friend and family groups:
ideas → votes → plan, to-dos, expenses with UPI settle-up, live location, SOS, memories and recap.

- Product spec: [`docs/PRODUCT.md`](docs/PRODUCT.md) · Build rules: [`CLAUDE.md`](CLAUDE.md)
- What was built per milestone, decisions and test results: [`docs/DECISIONS.md`](docs/DECISIONS.md)
- Running locally and deploying: [`docs/DEPLOY.md`](docs/DEPLOY.md) · Store forms: [`docs/STORE.md`](docs/STORE.md)

## Stack
Expo SDK 58 (React Native, Expo Router, TypeScript strict, dev builds) · Supabase (Postgres + RLS,
Auth, Storage, Realtime, Edge Functions) · PowerSync (offline SQLite sync; web uses the PowerSync
Web SDK) · Mapbox · Google Places · Expo push · RevenueCat + Razorpay · Sentry · PostHog.

## Quick start
```bash
npm install
cp .env.example .env            # then fill keys (see docs/DEPLOY.md)
npx supabase start && npx supabase db reset
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -c "create database powersync_storage"
cp powersync/.env.example powersync/.env
docker compose -f powersync/docker-compose.yaml up -d
npx expo run:android            # development build (not Expo Go)
```
Demo login after `db reset`: `arjun@demo.getaway.app` / `getaway-demo` (also priya@, rahul@, sneha@).

## Tests
```bash
npm run typecheck && npm run lint
npm test                        # unit: money, ordering, ids, UPI, geo, plan moves, location policy, SOS
npm run test:db                 # migrations + RLS/trigger tests on a throwaway Postgres
node e2e/web/<flow>.mjs ...     # browser flows against the local stack (see docs/DECISIONS.md)
maestro test e2e/maestro        # device flows
```

## Layout
```
app/            Expo Router screens: (auth), (app) → account home, group, trip/[tripId]/(tabs) Plan·Map·More, join/[code]
src/ui          design system (tokens from the founder's logo + reference screen)
src/db          PowerSync schema, connector, local mutations, sync state (pending / synced / failed)
src/features    auth, groups, invites, trips, ideas, plan, todos, expenses, map, location, sos, memories, pass, settings
src/lib         money (paise), order (fractional index), uuid (v4/v5), upi, geo, razorpay
src/tasks       background location task (module scope)
supabase/       migrations, edge functions, SQL tests, seed
powersync/      sync streams + local service config
```
