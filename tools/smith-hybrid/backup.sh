#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
# Backup only tracked, non-secret project files. Never copy .env or global provider configs.
mkdir -p "$STATE/backups"
cd "$ROOT"
file="$STATE/backups/tracked-$(git rev-parse --short HEAD)-$(date +%Y%m%d-%H%M%S).tar.gz"
git archive --format=tar.gz -o "$file" HEAD
printf 'Created tracked-files backup: %s\n' "$file"
