#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
sim="$(realpath "${1:?Pass the checkout path of the MuJoCo simulator}")"
export MJ_WS_PORT
MJ_WS_PORT="$(python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')"
export MJ_REAL_ORIGIN="http://127.0.0.1:$MJ_WS_PORT"
export MJ_MODEL="$sim/example/models/pendulum/pendulum.xml"
export MUJOCO_GL=disable
log="$(mktemp)"
(
  cd "$sim"
  exec "${MJ_PYTHON:-python3}" -m mjviz stream
) > "$log" 2>&1 &
export MJ_DEMO_PID=$!
cleanup() {
  kill -CONT "$MJ_DEMO_PID" 2>/dev/null || true
  kill -TERM "$MJ_DEMO_PID" 2>/dev/null || true
  wait "$MJ_DEMO_PID" || true
  cat "$log"
  rm -f "$log"
}
trap cleanup EXIT
for attempt in {1..40}; do
  if curl -fsS "$MJ_REAL_ORIGIN/healthz" >/dev/null 2>&1; then break; fi
  kill -0 "$MJ_DEMO_PID"
  sleep .25
done
curl -fsS "$MJ_REAL_ORIGIN/healthz" >/dev/null
if [[ "${RECORD_DEMO:-0}" == 1 ]]; then
  bash script/ci/record_demo.sh
else
  bash script/ci/e2e.sh
fi
