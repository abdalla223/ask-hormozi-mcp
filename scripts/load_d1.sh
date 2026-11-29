#!/usr/bin/env bash
# Load the ask-hormozi corpus into D1 (remote).
# Usage: bash scripts/load_d1.sh [--local]
set -euo pipefail
cd "$(dirname "$0")/.."

DB_NAME="ask-hormozi-corpus"
FLAG="--remote"
if [ "${1:-}" = "--local" ]; then
  FLAG="--local"
fi

echo "Applying schema ($FLAG)..."
npx wrangler d1 execute "$DB_NAME" $FLAG --file migrations/0001_init.sql

for f in seed/*.sql; do
  echo "Loading $f ..."
  npx wrangler d1 execute "$DB_NAME" $FLAG --file "$f" --yes
done

echo "Done. Row counts:"
npx wrangler d1 execute "$DB_NAME" $FLAG --json \
  --command "SELECT (SELECT COUNT(*) FROM segments) AS segments, (SELECT COUNT(*) FROM docs) AS docs"
