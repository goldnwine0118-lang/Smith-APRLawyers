#!/usr/bin/env bash
set -euo pipefail
umask 077
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
STATE="${SMITH_HYBRID_HOME:-$HOME/.local/share/smith-hybrid}"
PORT="${SMITH_LOCAL_PORT:-11436}"
MODEL_NAME="Qwen3-1.7B-Q4_K_M.gguf"
MODEL="${SMITH_GGUF:-$STATE/models/$MODEL_NAME}"
MODEL_HASH=d2387ca2dbfee2ffabce7120d3770dadca0b293052bc2f0e138fdc940d9bc7b5
hash_file(){ if command -v sha256sum >/dev/null; then sha256sum "$1" | awk '{print $1}'; else shasum -a 256 "$1" | awk '{print $1}'; fi; }
verify_model(){ [ -f "$MODEL" ] && [ "$(hash_file "$MODEL")" = "$MODEL_HASH" ]; }
local_url(){ printf 'http://127.0.0.1:%s' "$PORT"; }
valid_port(){ [[ "$PORT" =~ ^[0-9]+$ ]] && [ "$PORT" -ge 1024 ] && [ "$PORT" -le 65535 ]; }
