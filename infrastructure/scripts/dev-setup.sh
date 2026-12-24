#!/usr/bin/env bash
set -e

echo "🚀 Setting up Three Bugs Workspace local environment..."

pnpm install
docker compose -f infrastructure/docker/docker-compose.yml up -d
pnpm --filter @threebugs/database dev:migrate

echo "✅ Environment setup complete! Run 'pnpm run dev' to start."
