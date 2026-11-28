#!/usr/bin/env bash
# Runs the migrations and pgTAP tests against a plain local Postgres (no Docker).
# Usage: PGHOST=... PGPORT=... PGUSER=postgres ./scripts/test-db-local.sh
# With the Supabase CLI and Docker, prefer:  supabase db reset && supabase test db
set -euo pipefail
cd "$(dirname "$0")/.."

DB="${TEST_DB:-getaway_test}"
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"

run() { psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$1" >/dev/null; }

echo "• Supabase stand-ins"
run scripts/supabase-stubs.sql
for f in supabase/migrations/*.sql; do
  echo "• $(basename "$f")"
  run "$f"
done
echo "• seed.sql"
run supabase/seed.sql

psql -q -d "$DB" -c "create extension if not exists pgtap" >/dev/null
echo "• pgTAP tests"
pg_prove -d "$DB" supabase/tests/database/*.sql
