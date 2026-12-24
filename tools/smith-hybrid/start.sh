#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
valid_port || { echo 'Invalid port' >&2; exit 1; }
verify_model || { echo 'Verified model missing; run setup.sh --model' >&2; exit 1; }
mkdir -p "$STATE/logs"
if curl -fsS --max-time 2 "$(local_url)/health" >/dev/null 2>&1; then
  if [ -f "$STATE/llama.pid" ] && curl -fsS --max-time 2 "$(local_url)/v1/models" | node -e 'let s="";process.stdin.on("data",c=>s+=c);process.stdin.on("end",()=>{try{process.exit(JSON.parse(s).data.some(x=>x.id==="smith-local")?0:1)}catch{process.exit(1)}})' ; then
    echo 'Smith model endpoint healthy'; exit 0
  fi
  echo 'Port occupied by another service; no service changed' >&2; exit 1
fi
BIN="${SMITH_LLAMA_BIN:-$STATE/runtime/llama-b13706/llama-server}"
if [ ! -x "$BIN" ]; then BIN=$(command -v llama-server || true); fi
[ -x "$BIN" ] || { echo 'llama-server unavailable' >&2; exit 1; }
threads="${SMITH_THREADS:-4}"; ctx="${SMITH_CTX:-2048}"; layers="${SMITH_GPU_LAYERS:-0}"
[[ "$threads" =~ ^[1-9][0-9]*$ && "$ctx" =~ ^[1-9][0-9]*$ && "$layers" =~ ^[0-9]+$ ]] || exit 1
nohup "$BIN" -m "$MODEL" --host 127.0.0.1 --port "$PORT" --alias smith-local -c "$ctx" -t "$threads" -ngl "$layers" --reasoning off > "$STATE/logs/llama.log" 2>&1 </dev/null &
pid=$!
printf '%s\n' "$pid" > "$STATE/llama.pid"
for i in {1..100}; do
  if curl -fsS --max-time 2 "$(local_url)/health" >/dev/null 2>&1; then echo 'Local runtime healthy'; exit 0; fi
  kill -0 "$pid" 2>/dev/null || { echo 'Runtime exited; inspect private log' >&2; exit 1; }
  sleep 1
done
echo 'Runtime startup timed out; remains tracked in PID file' >&2; exit 1
