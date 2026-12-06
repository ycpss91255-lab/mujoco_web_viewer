#!/usr/bin/env bash
set -euo pipefail
event="$1" attribution="$2" build="$3" chromium="$4" demo="$5"
printf 'commit-attribution=%s\ncall-docker-build=%s\nchromium-e2e=%s\ndemo-video=%s\n' \
  "$attribution" "$build" "$chromium" "$demo"
[[ "$attribution" == success && "$build" == success && "$chromium" == success ]]
[[ "$demo" == success || ( "$event" != pull_request && "$demo" == skipped ) ]]
