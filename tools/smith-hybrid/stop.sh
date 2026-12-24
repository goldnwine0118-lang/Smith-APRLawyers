#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
[ -f "$STATE/llama.pid" ] || exit 0
pid=$(cat "$STATE/llama.pid")
[[ "$pid" =~ ^[1-9][0-9]*$ ]] || { echo 'Invalid pid file' >&2; exit 1; }
if kill -0 "$pid" 2>/dev/null; then
  command_line=$(ps -p "$pid" -o command=)
  case "$command_line" in *llama-server*"$MODEL"*"--port $PORT"*) kill -TERM "$pid"; for i in {1..30}; do kill -0 "$pid" 2>/dev/null || break; sleep 1; done ;; *) echo 'PID no longer belongs to Smith runtime; not stopped' >&2; exit 1 ;; esac
fi
rm -f "$STATE/llama.pid"
