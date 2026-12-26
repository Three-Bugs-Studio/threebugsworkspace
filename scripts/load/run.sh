#!/usr/bin/env bash
# Measures how many people one server carries, with throwaway containers on this computer.
# Usage: bash scripts/load/run.sh [processors, default 0.1] [memory, default 512m]
# The defaults are the free plan of Render. Its smallest paid plan has 0.5 processors and 512m.
set -euo pipefail
cd "$(dirname "$0")/../.."

name="threebugs-load-$$"
url=http://127.0.0.1:4098
trap 'docker rm -f "$name-api" "$name-db" > /dev/null 2>&1; docker network rm "$name" > /dev/null 2>&1' EXIT

echo 'Building the API'
git ls-files -z --cached --others --exclude-standard | tar -c --null -T - | docker build --quiet --tag threebugs-load -f scripts/load/Dockerfile - > /dev/null

docker network create "$name" > /dev/null
docker run -d --name "$name-db" --network "$name" -e POSTGRES_PASSWORD=load postgres:17-alpine > /dev/null
until docker exec "$name-db" psql -U postgres -h 127.0.0.1 -c 'SELECT 1' > /dev/null 2>&1; do sleep 0.5; done
database="postgresql://postgres:load@$name-db:5432/postgres"
docker run --rm --network "$name" -e DATABASE_URL="$database" -e DIRECT_URL="$database" threebugs-load \
  pnpm --filter @threebugs/database deploy:migrate > /dev/null

echo "Starting it with ${1:-0.1} processors and ${2:-512m} of memory"
docker run -d --name "$name-api" --network "$name" -p 127.0.0.1:4098:4000 --cpus "${1:-0.1}" --memory "${2:-512m}" --memory-swap "${2:-512m}" \
  -e NODE_ENV=production -e DATABASE_URL="$database" -e JWT_SECRET="load-test-$(date +%s)-load-test-load-test" \
  -e FRONTEND_URL=https://load.example.com -e ALLOWED_ORIGINS=https://load.example.com -e API_URL=https://api.load.example.com \
  -e SMTP_URL=smtps://mail.example.com -e THROTTLE_LIMIT=1000000 threebugs-load > /dev/null
SECONDS=0
until curl -sf -m 5 "$url/api/v1/health" > /dev/null; do
  [ "$(docker inspect -f '{{.State.Running}}' "$name-api")" = true ] || { docker logs "$name-api" | tail -20; exit 1; }
  sleep 1
done
echo "It needed $SECONDS seconds to start"

SESSION=$(curl -sf "$url/api/v1/auth/register" -H 'content-type: application/json' \
  -d '{"name":"Load","email":"load@example.com","password":"correct-horse"}')
export SESSION
docker exec -i "$name-db" psql -U postgres -q -v ON_ERROR_STOP=1 < scripts/load/fill.sql

node scripts/load/ask.mjs "$url"
echo "Memory at the end: $(docker stats --no-stream --format '{{.MemUsage}}' "$name-api")"
