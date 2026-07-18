#!/usr/bin/env bash
# Idempotently create the isolated test database and apply all migrations.
# Trust auth on localhost → no password. Safe to re-run.
set -euo pipefail

DB_NAME="${TEST_DB_NAME:-echitthi_test}"
DB_USER="${TEST_DB_USER:-$(whoami)}"
export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"

createdb -U "$DB_USER" "$DB_NAME" 2>/dev/null && echo "created $DB_NAME" || echo "$DB_NAME already exists"

DATABASE_URL="postgresql://${DB_USER}@localhost:5432/${DB_NAME}" npx drizzle-kit migrate
echo "migrations applied to $DB_NAME"
