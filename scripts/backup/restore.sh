#!/usr/bin/env bash
# Puts a copy into a new, empty database: restore.sh <copy.dump.age> <backup-key.txt>
# Needs Docker, and RESTORE_DATABASE_URL (the direct address of the new database).
set -euo pipefail

: "${RESTORE_DATABASE_URL:?Set RESTORE_DATABASE_URL to the direct address of a new, empty database}"
: "${2:?Use: restore.sh <copy.dump.age> <backup-key.txt>}"

# Read here, because Git Bash on Windows and Docker name folders differently.
docker run --rm -i -e RESTORE_DATABASE_URL -e KEY="$(cat "$2")" postgres:18-alpine sh -euc '
  tables=$(psql -XAtc "SELECT count(*) FROM pg_tables WHERE schemaname = '\''public'\''" "$RESTORE_DATABASE_URL")
  [ "$tables" = 0 ] || { echo "This database is not empty. Nothing was changed."; exit 1; }
  apk add --quiet --no-progress age
  echo "$KEY" > /tmp/key
  age --decrypt --identity /tmp/key --output /tmp/copy.dump
  psql -Xqc "DROP SCHEMA public" "$RESTORE_DATABASE_URL"
  pg_restore --exit-on-error --no-owner --dbname="$RESTORE_DATABASE_URL" /tmp/copy.dump
  echo "Restored"' < "$1"
