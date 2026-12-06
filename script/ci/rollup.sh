#!/usr/bin/env bash
set -euo pipefail
attribution="$1" build="$2" chromium="$3"
printf 'commit-attribution=%s\ncall-docker-build=%s\nchromium-e2e=%s\n' "$attribution" "$build" "$chromium"
[[ "$attribution" == success && "$build" == success && "$chromium" == success ]]
