#!/bin/sh
# Runs inside the container of run.sh. The copy is only readable in here, and gone with the container.
set -eu

work=/tmp/backup
check_url="host=$work user=postgres dbname=postgres"
file="threebugs-$(date -u +%Y-%m-%dT%H%MZ).dump.age"
mkdir -p "$work"
apk add --quiet --no-progress age

# One line for each table: name, number of rows, and a sum over their content.
cat > "$work/count.sql" <<'SQL'
SELECT format('SELECT %L, count(*), coalesce(sum(hashtextextended(t::text, 0)::numeric), 0) FROM %I.%I t', tablename, schemaname, tablename)
FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename
\gexec
SQL

# Rules and triggers protect the data, so they must come back too.
cat > "$work/rules.sql" <<'SQL'
SELECT 'trigger', tgname, tgrelid::regclass::text FROM pg_trigger WHERE NOT tgisinternal
UNION ALL SELECT 'rule', conname, conrelid::regclass::text FROM pg_constraint WHERE connamespace = 'public'::regnamespace AND contype <> 'n'
UNION ALL SELECT 'index', indexname, tablename FROM pg_indexes WHERE schemaname = 'public'
ORDER BY 1, 2, 3;
SQL

echo 'Copying the database'
# One open transaction for the copy and the counting, so that both see the same moment while people keep working.
mkfifo "$work/ask"
psql -XAtq -v ON_ERROR_STOP=1 "$BACKUP_DATABASE_URL" < "$work/ask" > "$work/snapshot" &
counting=$!
exec 3> "$work/ask"
echo 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY; SELECT pg_export_snapshot();' >&3
until [ -s "$work/snapshot" ]; do
  kill -0 "$counting" 2>/dev/null || { echo 'Could not reach the database'; exit 1; }
  sleep 0.2
done
snapshot=$(head -n 1 "$work/snapshot")
pg_dump --format=custom --no-owner --no-privileges --schema=public --snapshot="$snapshot" --file="$work/copy.dump" "$BACKUP_DATABASE_URL"
printf '\\o %s/before\n\\i %s/count.sql\n\\i %s/rules.sql\n' "$work" "$work" "$work" >&3
exec 3>&-
wait "$counting"

echo 'Restoring the copy into an empty database'
chown -R postgres "$work"
su postgres -c "initdb --pgdata=$work/data --auth=trust --locale=C --encoding=UTF8" > /dev/null
su postgres -c "pg_ctl --pgdata=$work/data --options=\"-k $work -c listen_addresses=''\" --wait --log=$work/log start" > /dev/null
psql -Xq "$check_url" -c 'DROP SCHEMA public'
pg_restore --exit-on-error --no-owner --dbname="$check_url" "$work/copy.dump"
{ psql -XAtq -v ON_ERROR_STOP=1 "$check_url" -f "$work/count.sql"; psql -XAtq "$check_url" -f "$work/rules.sql"; } > "$work/after"

# An empty list would also be equal.
grep -q '^_prisma_migrations|' "$work/before" || { echo 'The copy has no tables of this app'; exit 1; }
if ! diff "$work/before" "$work/after" > "$work/difference"; then
  # Only names and numbers of rows, never content.
  echo 'The restored copy is different:'
  cut -d '|' -f 1,2 "$work/difference"
  exit 1
fi

age --recipient "$BACKUP_PUBLIC_KEY" --output "/backups/$file" "$work/copy.dump"
echo "Checked $(grep -c . "$work/before") tables and rules. Saved backups/$file"
