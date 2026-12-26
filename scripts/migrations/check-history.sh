#!/usr/bin/env bash
# Checks the list of migrations against the main branch, and against the schema.
# Usage: E2E_DATABASE_URL=<throwaway database> bash scripts/migrations/check-history.sh [base, default origin/main]
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${E2E_DATABASE_URL:?Set it to a throwaway database}"

folder=packages/database/prisma/migrations
base=$(git merge-base "${1:-origin/main}" HEAD)
# Prisma applies the folders in the order of their bytes, in every language.
export LC_ALL=C

changed=$(git diff --name-only --no-renames --diff-filter=MDT "$base" -- "$folder")
if [ -n "$changed" ]; then
  printf 'These migrations are already in main, so they may be applied. Add a new one instead of changing them:\n%s\n' "$changed"
  exit 1
fi

old=$(git ls-tree -d --name-only "$base:$folder" | sort)
last=$(tail -n 1 <<< "$old")
for path in "$folder"/*/; do
  name=$(basename "$path")
  if ! grep -qxF "$name" <<< "$old" && [[ "$name" < "$last" ]]; then
    echo "The migration $name must sort after $last, or it runs too early on a new database."
    exit 1
  fi
done

export DATABASE_URL="$E2E_DATABASE_URL" DIRECT_URL="$E2E_DATABASE_URL"
pnpm --filter @threebugs/database deploy:migrate
if ! (cd packages/database && pnpm exec prisma migrate diff --exit-code --from-url "$E2E_DATABASE_URL" --to-schema-datamodel prisma/schema.prisma); then
  echo 'The schema and the migrations do not say the same. Create the missing migration.'
  exit 1
fi
echo 'The migrations are in order.'
