#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
owned_image=
cleanup() {
  if [[ -n "$owned_image" ]]; then docker image rm "$owned_image" >/dev/null; fi
}
trap cleanup EXIT
if [[ -z "${VIEWER_IMAGE:-}" ]]; then
  owned_image="mujoco-web-viewer:verify-$(date +%s)-$$"
  docker build --target runtime --label "owner=${VIEWER_E2E_OWNER:-mujoco_web_viewer}" --tag "$owned_image" .
  export VIEWER_IMAGE="$owned_image"
fi
node test/e2e/scene.mjs
