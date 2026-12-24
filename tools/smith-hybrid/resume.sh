#!/usr/bin/env bash
set -euo pipefail
"$(dirname "$0")/setup.sh" "$@"
if [ "${1:-}" = --model ]; then "$(dirname "$0")/start.sh"; fi
"$(dirname "$0")/healthcheck.sh"
