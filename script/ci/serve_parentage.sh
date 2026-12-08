#!/usr/bin/env bash
set -euo pipefail
parent="${1:-1}"
read -ra children < "/proc/$parent/task/$parent/children" || true
for child in "${children[@]}"; do
  mapfile -d '' -t args < "/proc/$child/cmdline" 2>/dev/null || continue
  if [[ "${args[0]##*/}" == node && "${args[1]-}" == /app/node_modules/serve/build/main.js ]]; then
    exit 0
  fi
done
echo "Expected a direct Node serve child of PID $parent" >&2
exit 1
