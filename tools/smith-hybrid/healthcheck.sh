#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
valid_port || exit 1
for c in git node npm python3 opencode hermes llama-server; do if command -v "$c" >/dev/null; then printf '%s: available\n' "$c"; else printf '%s: unavailable in PATH\n' "$c"; fi; done
if verify_model; then echo 'Model: SHA256 verified'; else echo 'Model: missing or wrong checksum'; fi
if curl -fsS --max-time 5 "$(local_url)/health" >/dev/null; then echo 'Model server: healthy'; else echo 'Model server: unavailable'; fi
if [ -n "${CLASSAI_API_KEY:-}" ]; then echo 'Classai credential: present (not validated)'; else echo 'Classai credential: absent'; fi
echo 'Cloud inference: disabled by default; no credit use'
