#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
mkdir -p "$STATE/models" "$STATE/runtime" "$STATE/logs" "$STATE/cache"
for cmd in node npm curl; do command -v "$cmd" >/dev/null || { echo "Missing $cmd" >&2; exit 1; }; done
node -e 'if (+process.versions.node.split(".")[0]<22) process.exit(1)' || { echo 'Node 22+ required' >&2; exit 1; }
cd "$ROOT"
lock_hash=$(hash_file package-lock.json)
if [ ! -f "$STATE/deps.sha" ] || [ "$(cat "$STATE/deps.sha")" != "$lock_hash" ] || [ ! -x node_modules/.bin/vite ]; then
  npm_config_cache="$STATE/cache/npm" npm ci --no-fund --no-audit
  printf '%s\n' "$lock_hash" > "$STATE/deps.sha"
fi
# Download only on explicit --model and after checking local hardware. No paid APIs.
if [ "${1:-}" = --model ]; then
  if ! verify_model; then
    available=$(df -Pk "$STATE" | awk 'END{print $4}')
    [ "$available" -ge 2500000 ] || { echo 'Need at least 2.5 GB available' >&2; exit 1; }
    ram=$(if [ "$(uname -s)" = Darwin ]; then sysctl -n hw.memsize; else awk '/MemTotal/{print $2*1024}' /proc/meminfo; fi)
    awk -v n="$ram" 'BEGIN{exit !(n>=6000000000)}' || { echo 'Need at least 6 GB RAM for this pilot' >&2; exit 1; }
  fi
  # Verify a runnable runtime before downloading the large model.
  BIN="${SMITH_LLAMA_BIN:-$STATE/runtime/llama-b13706/llama-server}"
  if [ -n "${SMITH_LLAMA_BIN:-}" ] && [ ! -x "$BIN" ]; then
    echo "Configured SMITH_LLAMA_BIN is not executable" >&2; exit 1
  fi
  if [ ! -x "$BIN" ]; then BIN=$(command -v llama-server || true); fi
  if [ ! -x "$BIN" ]; then
    case "$(uname -s):$(uname -m)" in
      Linux:x86_64) platform=ubuntu-x64; sha=08e18ed1329cfde9c86605ca414719e9de5079872a85f7dcfbd0e56ab769385d ;;
      Linux:aarch64|Linux:arm64) platform=ubuntu-arm64; sha=3023fed766c23ce40f8741ed1a221a1aa31a4469f6d42973618daa962c6f0f60 ;;
      Darwin:arm64) platform=macos-arm64; sha=31b680bccede959f12fdae5e0e873160be0c075d068a352a8e5d68441080aceb ;;
      *) echo 'Install official llama.cpp runtime for this architecture, then rerun.' >&2; exit 1 ;;
    esac
    archive="$STATE/runtime/llama-b13706-$platform.tar.gz"
    curl -fL --retry 1 --connect-timeout 15 --max-time 180 -o "$archive.partial" "https://github.com/ggml-org/llama.cpp/releases/download/b13706/llama-b13706-bin-$platform.tar.gz"
    [ "$(hash_file "$archive.partial")" = "$sha" ] || { echo 'Runtime checksum mismatch' >&2; exit 1; }
    mv "$archive.partial" "$archive"
    tar -xzf "$archive" -C "$STATE/runtime"
    BIN="$STATE/runtime/llama-b13706/llama-server"
  fi
  [ -x "$BIN" ] && "$BIN" --version >/dev/null 2>&1 || { echo "Runtime verification failed; no model downloaded" >&2; exit 1; }
  if ! verify_model; then
    mkdir -p "$(dirname "$MODEL")"
    curl -fL --retry 2 --connect-timeout 20 --max-time 1200 -o "$MODEL.partial" 'https://huggingface.co/ggml-org/Qwen3-1.7B-GGUF/resolve/daeb8e2d528a760970442092f6bf1e55c3b659eb/Qwen3-1.7B-Q4_K_M.gguf'
    [ "$(hash_file "$MODEL.partial")" = "$MODEL_HASH" ] || { echo 'Model checksum mismatch; partial file not activated' >&2; exit 1; }
    mv "$MODEL.partial" "$MODEL"
  fi
fi
npm test
npm run build
printf 'Verified dependency, test and build checkpoint. Runtime/model setup requires --model.\n'
