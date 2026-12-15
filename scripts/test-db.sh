#!/bin/bash
set -euo pipefail
: "${GTE_TEST_DATABASE_URL:?Set GTE_TEST_DATABASE_URL to an isolated local test database. Never use a production database.}"
if [[ "$GTE_TEST_DATABASE_URL" != *127.0.0.1* && "$GTE_TEST_DATABASE_URL" != *localhost* ]]; then echo 'Refusing non-local database'; exit 1; fi
psql "$GTE_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/bootstrap.sql
for migration in supabase/migrations/*.sql; do psql "$GTE_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f "$migration"; done
psql "$GTE_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/seed.sql
psql "$GTE_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/database.sql

psql "$GTE_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/calendar.sql
