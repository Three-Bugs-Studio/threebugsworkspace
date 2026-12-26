#!/usr/bin/env bash
# During an update the old server still runs on the new database. This proves that it can:
# it runs the end-to-end tests of the main branch on a database with the new migrations.
# Usage: E2E_DATABASE_URL=<empty throwaway database> bash scripts/migrations/check-old-server.sh [base, default origin/main]
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${E2E_DATABASE_URL:?Set it to an empty throwaway database}"

folder=packages/database/prisma/migrations
base=$(git merge-base "${1:-origin/main}" HEAD)

new=$(comm -13 <(git ls-tree -d --name-only "$base:$folder" | sort) <(cd "$folder" && printf '%s\n' */ | tr -d / | sort))
if [ -z "$new" ]; then
  echo 'There is no new migration, so there is nothing to check.'
  exit 0
fi
printf 'New migrations:\n%s\n' "$new"

export DATABASE_URL="$E2E_DATABASE_URL" DIRECT_URL="$E2E_DATABASE_URL"
old_code=$(mktemp -d)
trap 'rm -rf "$old_code"' EXIT
git archive "$base" | tar -x -C "$old_code"

(
  cd "$old_code"
  pnpm install --frozen-lockfile --prefer-offline
  pnpm --filter '@threebugs/api...' build
  pnpm --filter @threebugs/database deploy:migrate
  # These tests leave studios with projects, tasks and tickets behind, so the new migrations meet real rows.
  pnpm --filter @threebugs/api test:e2e separation
)
pnpm --filter @threebugs/database deploy:migrate
if ! (cd "$old_code" && pnpm --filter @threebugs/api test:e2e); then
  echo 'The old server does not work with the new migrations. Split the change: first add, and remove in a later update.'
  exit 1
fi
echo 'The old server works with the new migrations.'
