#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
cd "$ROOT"
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo 'Tracked changes exist; preserve them before updating' >&2; exit 1; }
# No pull/merge, provider change or deployment. Test current pinned dependencies.
"$HERE/setup.sh" "$@"
