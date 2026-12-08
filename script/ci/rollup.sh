#!/usr/bin/env bash
set -euo pipefail
jobs=(commit-attribution call-docker-build chromium-e2e runtime-boot verify-tag-on-main)
[[ "$#" -eq "${#jobs[@]}" ]] || exit 1
result=0
for job in "${jobs[@]}"; do
  printf '%s=%s\n' "$job" "$1"
  [[ "$1" == success ]] || result=1
  shift
done
exit "$result"
