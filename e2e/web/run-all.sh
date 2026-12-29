#!/usr/bin/env bash
# Runs every web flow against the local stack, in order, from a freshly reset seed.
# Prereqs: supabase start (db reset just done), PowerSync on :8080, web build served on :8081
# (node scripts/serve-web.mjs <dist> 8081), Playwright, and Deno (DENO=path) for the edge functions.
set -uo pipefail
cd "$(dirname "$0")/../.."
OUT=${OUT:-/tmp/getaway-e2e}; mkdir -p "$OUT"
BASE=http://localhost:8081; SB=http://127.0.0.1:54321
DB=postgresql://postgres:postgres@127.0.0.1:54322/postgres
ANON=$(npx supabase status -o json 2>/dev/null | python3 -c "import sys,json;print(json.load(sys.stdin)['ANON_KEY'])")
SVC=$(npx supabase status -o json 2>/dev/null | python3 -c "import sys,json;print(json.load(sys.stdin)['SERVICE_ROLE_KEY'])")
DENO=${DENO:-deno}
export SUPABASE_URL=$SB SUPABASE_ANON_KEY=$ANON SUPABASE_SERVICE_ROLE_KEY=$SVC NO_PROXY=127.0.0.1,localhost
serve_fn() { pkill -f "functions/.*/index.ts" 2>/dev/null; sleep 1; ("$DENO" run --allow-net --allow-env --allow-read "supabase/functions/$1/index.ts" >"$OUT/$1.log" 2>&1 &); for __w in 1; do sleep 1; done; }
run() { echo "== $1"; node "e2e/web/$1" "${@:2}" 2>&1 | grep -E "✓|✗|\"ok\"|seconds|Error" ; }

run smoke.mjs $BASE "$OUT"
psql $DB -qAtc "insert into invites (code, trip_id, created_by) values ('MUNNAR2026','c0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000001')"
run join.mjs $BASE MUNNAR2026 "$OUT"
run m2-collab.mjs $BASE "$OUT"
run m3-settle.mjs $BASE "$OUT"
psql $DB -qAtc "update trips set stage_override='active' where id='c0000000-0000-4000-8000-000000000002';
  insert into location_shares (trip_id,user_id,ends_at) values ('c0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000002', now()+interval '3 hours');
  insert into last_locations (id,trip_id,user_id,lat,lng,battery,moving,updated_at) values (public.natural_id('loc:c0000000-0000-4000-8000-000000000002:a0000000-0000-4000-8000-000000000002'),'c0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000002',10.0889,77.0595,0.64,true, now() - interval '3 minutes');
  update profile_contacts set phone='+91 98765 43210' where id='a0000000-0000-4000-8000-000000000001';"
run m5-live.mjs $BASE "$OUT" $SB "$ANON"
serve_fn sos-dispatch
run m6-sos.mjs $BASE "$OUT" $SB "$ANON" http://127.0.0.1:8000
run m7-memories.mjs $BASE "$OUT" "${PHOTO:-$OUT/beach.jpg}"
REVENUECAT_WEBHOOK_AUTH=test-webhook-secret serve_fn revenuecat-webhook
run m8-pass.mjs $BASE http://127.0.0.1:8000 test-webhook-secret
pkill -f "functions/.*/index.ts" 2>/dev/null
