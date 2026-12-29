#!/usr/bin/env bash
# Runs migrations + SQL tests against a throwaway Postgres.
# Uses $TEST_DATABASE_URL if set (must be an empty database you can drop objects in);
# otherwise starts a temporary local cluster (needs the postgres binaries, e.g. postgresql-16).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
cleanup() { :; }
if [[ -z "${TEST_DATABASE_URL:-}" ]]; then
  PGBIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)"
  [[ -x "$PGBIN/initdb" ]] || { echo "No postgres binaries found; set TEST_DATABASE_URL"; exit 1; }
  TMP="$(mktemp -d)"; chmod 777 "$TMP"
  RUNAS=(); if [[ "$(id -u)" == 0 ]]; then RUNAS=(runuser -u postgres --); fi
  "${RUNAS[@]}" "$PGBIN/initdb" -D "$TMP/data" -U postgres -A trust >/dev/null
  PORT=$((54000 + RANDOM % 900))
  "${RUNAS[@]}" "$PGBIN/pg_ctl" -D "$TMP/data" -o "-p $PORT -k $TMP -c listen_addresses=''" -w start >/dev/null
  cleanup() { "${RUNAS[@]}" "$PGBIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null || true; rm -rf "$TMP"; }
  TEST_DATABASE_URL="postgresql://postgres@/postgres?host=$TMP&port=$PORT"
fi
trap cleanup EXIT
export PGOPTIONS="-c client_min_messages=warning"
PSQL=(psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -q -X)
"${PSQL[@]}" -f "$HERE/00_supabase_shim.sql" >/dev/null
for f in "$ROOT"/supabase/migrations/*.sql; do "${PSQL[@]}" -f "$f" >/dev/null; done
echo "migrations applied"
fail=0
for t in "$HERE"/[1-9]*_test.sql; do
  if out=$("${PSQL[@]}" -f "$t" 2>&1); then echo "PASS $(basename "$t")"; else echo "FAIL $(basename "$t")"; echo "$out"; fail=1; fi
done
exit $fail
