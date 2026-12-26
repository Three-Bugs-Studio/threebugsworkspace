#!/usr/bin/env bash
# Makes an encrypted copy of the database in the folder "backups", and proves that it can be restored.
# Needs Docker, and two settings: BACKUP_DATABASE_URL (the direct address) and BACKUP_PUBLIC_KEY (starts with age1).
set -euo pipefail

: "${BACKUP_DATABASE_URL:?Set BACKUP_DATABASE_URL to the direct address of the database}"
: "${BACKUP_PUBLIC_KEY:?Set BACKUP_PUBLIC_KEY to the public key of the backups}"

cd "$(dirname "$0")/../.."
mkdir -p backups
# Git Bash on Windows would change the paths inside the container.
export MSYS_NO_PATHCONV=1
folder=$(pwd -W 2>/dev/null || pwd)

# Newer than the database, because an older tool cannot copy it.
docker run --rm \
  -e BACKUP_DATABASE_URL -e BACKUP_PUBLIC_KEY \
  -v "$folder/scripts/backup:/scripts:ro" -v "$folder/backups:/backups" \
  postgres:18-alpine sh /scripts/copy-and-check.sh
