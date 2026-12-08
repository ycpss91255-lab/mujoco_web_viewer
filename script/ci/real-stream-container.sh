#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

image="${1:?Pass the simulator stream image}"
export MJ_WS_PORT
MJ_WS_PORT="$(python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')"
export MJ_REAL_ORIGIN="http://127.0.0.1:$MJ_WS_PORT"
export MJ_WS_AUTH_KEY="${MJ_WS_AUTH_KEY:-}"
log="$(mktemp)"
container=
workload=
cleanup() {
  if [[ -n "$container" ]]; then docker rm --force "$container" >/dev/null; fi
  if [[ -n "$workload" ]]; then wait "$workload" || true; fi
  cat "$log"
  rm -f -- "$log"
}
trap cleanup EXIT

container="$(docker run --detach --init --network host --label "owner=${VIEWER_E2E_OWNER:-mujoco_web_viewer}" \
  -e MJ_WS_PORT -e MJ_WS_AUTH_KEY -e MUJOCO_GL=disable "$image")"
docker exec "$container" mj-up stream >"$log" 2>&1 &
workload=$!
for attempt in {1..40}; do
  if curl -fsS --max-time 2 "$MJ_REAL_ORIGIN/healthz" >/dev/null 2>&1; then break; fi
  kill -0 "$workload"
  sleep .25
done
curl -fsS --max-time 2 "$MJ_REAL_ORIGIN/healthz" >/dev/null
bash script/ci/e2e.sh
