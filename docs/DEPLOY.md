# Deploying Getaway

## Local development

```bash
cp .env.example .env                 # fill EXPO_PUBLIC_SUPABASE_ANON_KEY from `npx supabase status`
npx supabase start                   # Postgres, Auth, Storage, Realtime (Docker)
npx supabase db reset                # migrations + seed (arjun@demo.getaway.app / getaway-demo)
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -c "create database powersync_storage"
cp powersync/.env.example powersync/.env
docker compose -f powersync/docker-compose.yaml up -d   # PowerSync on :8080
npx expo run:android   # or run:ios — development build (NOT Expo Go)
npx expo start --web   # web join + light participation
```

Tests: `npm test` (unit), `npm run test:db` (migrations + RLS on a throwaway Postgres),
`node e2e/web/smoke.mjs` / `node e2e/web/join.mjs <base> <code>` (web, against the local stack),
`maestro test e2e/maestro` (device flows).

## Supabase (production)

1. Create the project in **ap-south-1 (Mumbai)**.
2. `npx supabase link --project-ref <ref>` then `npx supabase db push`.
3. Auth → Providers: enable Email (**Confirm email ON**), Google, Apple.
   Redirect URLs: `https://<domain>/**`, `getaway://**`.
4. Edge function secrets: `npx supabase secrets set GOOGLE_PLACES_API_KEY=... MAPBOX_SECRET_TOKEN=... EXPO_ACCESS_TOKEN=... REVENUECAT_WEBHOOK_AUTH=... RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=...`
5. Schedule `purge-locations` daily (Dashboard → Edge Functions → Schedules, or pg_cron).

## PowerSync (production)

PowerSync Cloud instance in the closest region, connected to the Supabase database
(the `powersync` publication is created by migrations). Client auth: Supabase (JWKS).
Deploy `powersync/sync-config.yaml`. Set `EXPO_PUBLIC_POWERSYNC_URL`.

## Join-link domain (Universal Links / App Links)

The web build (`npx expo export -p web`, SPA output) is served from `https://<domain>`:

- Every unknown path must fall back to `index.html` (SPA), so `/join/<code>` works on the web.
- `/.well-known/apple-app-site-association` (from `public/.well-known/`) must be served as
  `application/json`, no extension, no redirect. Replace `TEAMID` with your Apple Team ID.
- `/.well-known/assetlinks.json`: replace the fingerprint with the **Play App Signing** SHA-256
  (Play Console → Setup → App signing).
- Set `EXPO_PUBLIC_APP_DOMAIN=<domain>` in EAS env for all profiles; `app.config.ts` adds
  `applinks:<domain>` (iOS) and an `autoVerify` intent filter for `/join` (Android).
- Netlify/Vercel/Cloudflare Pages: add a rewrite `/* → /index.html 200` and a header rule for
  the AASA content type.

Check: `https://app-site-association.cdn-apple.com/a/v1/<domain>` and
`https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://<domain>&relation=delegate_permission/common.handle_all_urls`.

## EAS

```bash
npx eas-cli@latest init
npx eas-cli@latest build --profile development --platform all
```
Secrets as EAS environment variables (see `.env.example`). Never ship the service-role key.
