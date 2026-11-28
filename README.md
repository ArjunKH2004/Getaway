# Getaway backend

The Supabase backend for Getaway: database, security rules, server functions, storage, realtime and offline sync rules. It follows the product spec in `docs/getaway.md` (Part A, sections 9–13).

**Status:** the database and its security rules pass 94 automated tests, and the edge functions type-check and pass their unit tests. It has **not** yet been called against live openrouteservice, Expo or RevenueCat accounts. Do that with the steps below.

## What's in here

```
supabase/
  config.toml                 local dev config (Supabase CLI)
  migrations/
    …100_core_schema.sql      tables, constraints, indexes
    …200_security.sql         membership helpers, privileges, row-level security
    …300_logic.sql            triggers + RPCs: joining, voting, money, location, SOS, deletion
    …400_storage_realtime.sql photo/receipt buckets, private realtime channels
    …500_jobs_webhooks.sql    pg_net calls to functions, cleanup jobs (pg_cron), PowerSync publication
  seed.sql                    demo data for local dev (4 users, Goa + Munnar trips)
  tests/database/             pgTAP tests (access control + business rules)
  functions/
    places-search/            place search (openrouteservice / OpenStreetMap; key stays on server)
    travel-times/             travel time between stops (openrouteservice), cached
    optimize-day/             "Optimize my day" (openrouteservice / VROOM, Trip Pass)
    sos-dispatch/             pushes an SOS to the trip group, records honest delivery status
    send-notifications/       delivers queued push notifications
    revenuecat-webhook/       records purchases, unlocks Trip Pass / Plus
    delete-account/           DPDP erasure
    export-data/              DPDP "download my data"
    _shared/                  HTTP, Supabase, push and routing helpers
    tests/                    Deno unit tests
    .env.example              secrets the functions need
powersync/sync-rules.yaml     what each device downloads for offline use
scripts/
  test-db-local.sh            run migrations + tests on plain Postgres (no Docker)
  supabase-stubs.sql          stand-ins for Supabase's auth/storage/realtime (tests only)
```

## How the main features work

| Feature | How it's built |
|---|---|
| Create group / trip | App inserts a row (works offline). Triggers make the creator owner/organizer. |
| Join from a link | `preview_invite(code)` works before sign-in (web join page). `join_with_invite(code)` joins the trip **and** its group, respects expiry, max uses and the member limit. |
| Who can see what | Row-level security on every table. Trip contents are visible only to trip members; group members can see that a trip exists. Outsiders see nothing. |
| Ideas + voting | An idea becomes *agreed* automatically when a majority of trip members vote yes (rule in `private.idea_is_agreed`, easy to change), or when the organizer approves it. Adding it to the plan marks it *planned*. |
| Plan and to-dos | Any member can edit and reorder (fractional `sort_key`, byte-ordered). |
| Expenses | Integer paise. `save_expense(expense, shares)` saves an expense and its shares atomically and rejects shares that don't add up. |
| Balances and settle-up | `trip_balances(trip)` and `suggest_settlements(trip)` (fewest payments). `get_trip_payees(trip)` returns UPI IDs on demand; they're never synced to devices. Settlements go *initiated → paid (payer) → confirmed (receiver)*, enforced by trigger. Getaway never moves money. |
| Live location | Only while the user has an active `location_shares` row. Shares are capped at the end of the trip (in the trip's time zone). Only the latest position is stored, never a history. Stopping a share deletes the position, and a job deletes everything 24 h after the trip ends. Live updates go over private realtime channels `trip:{id}:loc`, open only to trip members. |
| SOS | The insert triggers `sos-dispatch` immediately. Receipts record *pushed* (server) separately from *delivered/seen* (recipient's device), so the app never claims delivery it can't prove. SOS alerts can be resolved but not edited. |
| Notifications | Triggers queue rows in `notification_outbox`. `send-notifications` delivers them through Expo Push, respecting per-user preferences. Retries run every 2 minutes. |
| Trip Pass / Plus | Only the RevenueCat webhook can set `trips.pass_active` or entitlements. A trigger stops the app from changing them, even for organizers. |
| Account deletion | Organizer roles pass to another member, files are deleted, and the account is removed. Shared expenses stay for the group as "former member", so balances still add up. |

## Run the tests

**With Docker and the Supabase CLI (recommended):**

```bash
supabase start
```

```bash
supabase db reset
```

```bash
supabase test db
```

**Without Docker:** use any Postgres 16+ with the pgTAP extension installed:

```bash
PGHOST=localhost PGPORT=5432 PGUSER=postgres ./scripts/test-db-local.sh
```

**Edge function unit tests and type-check:**

```bash
deno test --allow-env supabase/functions/tests/
```

```bash
deno check supabase/functions/*/index.ts
```

**Demo logins** after `supabase db reset` (local only): `asha@example.com`, `ben@example.com`, `chitra@example.com`, `dev@example.com`. The password is `getaway-demo-1`. The Munnar invite code is `MUNNAR26`.

## Set up the cloud project

### 1. Create and link the project

1. Create a project at supabase.com in **Mumbai (ap-south-1)**, so data stays in India.
2. Link and push the schema:

```bash
supabase link --project-ref <your-project-ref>
```

```bash
supabase db push
```

`db push` doesn't run `seed.sql`, so no demo data reaches production.

### 2. Extensions and Vault secrets

The migration enables `pg_net` and `pg_cron` if your plan offers them. Check under **Database → Extensions**. Then run this once in the SQL editor:

```sql
select vault.create_secret('https://<your-project-ref>.supabase.co', 'project_url');
select vault.create_secret('<same value as EDGE_WEBHOOK_SECRET>', 'edge_webhook_secret');
```

If `pg_cron` was enabled *after* the migration ran, schedule the jobs manually. The four `cron.schedule(...)` lines are at the end of `…500_jobs_webhooks.sql`.

### 3. Auth

Under **Authentication → Providers**:

- **Email:** on, with confirmations on.
- **Google:** add the Web, iOS and Android client IDs. Native sign-in uses ID tokens.
- **Apple:** required on iOS if Google sign-in is offered.

Redirect URLs: `getaway://auth-callback` and `https://<your-domain>/join/*`.

At sign-up, the app sends `is_adult_confirmed: true` in the user metadata after the 18+ check. The profile is created automatically from it.

### 4. Edge functions

```bash
cp supabase/functions/.env.example supabase/functions/.env
```

Fill in the values, then:

```bash
supabase secrets set --env-file supabase/functions/.env
```

```bash
supabase functions deploy
```

`sos-dispatch`, `send-notifications` and `revenuecat-webhook` are deployed without JWT checks (set in `config.toml`). They check their own shared secret instead.

### 5. PowerSync (offline sync)

1. Create a PowerSync instance and connect it to your Supabase Postgres. PowerSync's Supabase guide gives the replication role SQL, roughly:

   ```sql
   create role powersync_role with replication bypassrls login password '<strong password>';
   grant select on all tables in schema public to powersync_role;
   ```

   The `powersync` publication is already created by the migrations.
2. Turn on Supabase Auth in PowerSync so it accepts the app's Supabase JWTs.
3. Deploy `powersync/sync-rules.yaml`.

### 6. RevenueCat

- Webhook URL: `https://<ref>.supabase.co/functions/v1/revenuecat-webhook`. Set its Authorization header to your `REVENUECAT_WEBHOOK_AUTH` value.
- Products: a consumable whose id contains `trip_pass`, and subscriptions whose ids contain `plus`.
- In the app: call `Purchases.logIn(<supabase user id>)`. Before buying a pass, call `Purchases.setAttributes({ trip_pass_trip_id: <trip id> })`.

## How the app should use the backend

- **Writes go through PowerSync's local database.** In the upload connector:
  - Send plain table operations as upserts and deletes.
  - Send an expense and its shares together through `rpc('save_expense', …)`.
  - Treat Postgres error codes `42501`, `23xxx`, `22xxx` and `P0001` as **permanent failures**: mark the change *failed* and don't retry. Errors raised with `P0001` carry a human-readable message and a short `hint` code such as `trip_full` or `last_organizer`.
- **Online-only calls:**
  - RPCs: `join_with_invite`, `preview_invite`, `get_trip_payees`, `trip_balances`, `suggest_settlements`, `expense_issues`.
  - Functions: `places-search`, `travel-times`, `optimize-day`, `delete-account`, `export-data`.
- **Columns the app must not try to set:** `pass_active`, `member_limit` and `created_by` on trips, and `pushed_at` on SOS receipts. Triggers silently keep the server's values.
- **Storage paths:**
  - `memories/{trip_id}/{user_id}/{uuid}.jpg`
  - `receipts/{trip_id}/{user_id}/{uuid}.jpg`
  - `avatars/{user_id}/{uuid}.jpg`
- **Realtime:** join `trip:{trip_id}:loc` with `{ config: { private: true } }`. Also upsert `last_locations`, so positions survive restarts and work offline.
- **SOS receipts:** when a recipient's app receives an SOS push, it updates its own receipt's `delivered_at`. When the alert is opened, it sets `seen_at`.

## Before launch

- [ ] Deploy to a staging project and run the full app flow against it.
- [ ] Check the PowerSync sync rules against current PowerSync docs (Sync Streams may be preferred now).
- [ ] Confirm the Supabase API key setup. Newer projects use publishable/secret keys; the functions read `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] Load-test realtime location at your expected trip sizes.
- [ ] Have a lawyer review the DPDP handling (consents, retention, deletion, export).
- [ ] Maps and routing use free services with no card (openrouteservice for search/routing, OpenFreeMap tiles in the app). Check their daily quotas against real usage; India place data is weaker than Google's.
- [ ] Not built yet: Razorpay web checkout for the Trip Pass, the operator workspace (Phase 4), and recap video.
