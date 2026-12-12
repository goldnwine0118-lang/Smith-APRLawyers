#!/bin/sh
set -eu
cd "$(dirname "$0")"
command -v node >/dev/null || { echo 'Node.js 22+ diperlukan.' >&2; exit 1; }
command -v ollama >/dev/null || { echo 'Pasang Ollama dari https://ollama.com/download dahulu.' >&2; exit 1; }
export OLLAMA_HOST=127.0.0.1:11436 OLLAMA_NO_CLOUD=1 SMITH_OLLAMA_PORT=11436
export SMITH_MODEL="${SMITH_MODEL:-qwen2.5:3b}"
case "$SMITH_MODEL" in *[Cc][Ll][Oo][Uu][Dd]*) echo 'Pilih model lokal.' >&2; exit 1;; esac
if curl -fsS --max-time 1 http://127.0.0.1:11436/api/version >/dev/null 2>&1; then
 echo 'Port Ollama privat Smith sudah digunakan. Hentikan sesi lama sebelum menjalankan ulang.' >&2; exit 1
fi
ollama serve &
runner=$!
trap 'kill "$runner" 2>/dev/null || true' EXIT
trap 'exit 130' INT TERM
n=0
while ! curl -fsS --max-time 1 http://127.0.0.1:11436/api/version >/dev/null 2>&1; do
 kill -0 "$runner" 2>/dev/null || { echo 'Ollama tidak bisa dimulai.' >&2; exit 1; }
 n=$((n+1)); [ "$n" -lt 30 ] || { echo 'Ollama belum siap.' >&2; exit 1; }; sleep 1
done
kill -0 "$runner" 2>/dev/null || { echo 'Ollama tidak bisa dimulai.' >&2; exit 1; }
if [ "${1:-}" = "--install-model" ]; then ollama pull "$SMITH_MODEL"; fi
node server.mjs
