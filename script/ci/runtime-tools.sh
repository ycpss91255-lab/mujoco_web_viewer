#!/usr/bin/env bash
set -euo pipefail
if command -v sudo >/dev/null && sudo -n true 2>/dev/null; then
  echo 'Passwordless sudo is available' >&2
  exit 1
fi
for tool in npm npx corepack git sudo; do
  if command -v "$tool" >/dev/null; then
    echo "Unexpected runtime tool: $tool" >&2
    exit 1
  fi
done
