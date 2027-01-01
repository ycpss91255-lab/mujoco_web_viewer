#!/usr/bin/env bash
set -euo pipefail
root="${RUNTIME_BOOT_REPO_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)}"

# Python's TOML parser preserves the literal environment values.
environment="$(python3 - "$root/setup.toml" <<'PY'
import sys
import tomllib

with open(sys.argv[1], "rb") as config:
    settings = tomllib.load(config).get("environment", {})
pairs = dict(value.split("=", 1) for key, value in settings.items() if key.startswith("env_"))
for key in ("MJ_WS_HOST", "MJ_WS_PORT", "SERVE_PORT"):
    if key not in pairs:
        sys.exit(f"Missing setup.toml environment: {key}")
for key, value in pairs.items():
    print(f"{key}={value}")
PY
)"
if [[ "${1:-}" == --print-expected-env ]]; then
  printf '%s\n' "$environment"
  exit 0
fi

work="$(mktemp -d)"
project="mj-boot-${work##*.}"
project="${project,,}"
image=
started=0
project_containers() {
  docker ps -aq --filter "label=com.docker.compose.project=$project" --filter label=com.docker.compose.service=runtime
}
cleanup() {
  if (( started )); then
    while IFS= read -r id; do
      if [[ -n "$id" ]]; then docker rm -f "$id" >/dev/null || true; fi
    done < <(project_containers)
  fi
  if [[ -n "$image" ]]; then docker image rm "$image" >/dev/null; fi
  rm -rf -- "$work"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
mkdir "$work/$project"
git -C "$root" ls-files -z | tar -C "$root" --null -T - -cf - | tar -C "$work/$project" -xf -
cd "$work/$project"
port="$(python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')"
expected=()
{
  printf '[project]\nname = "%s"\n\n[environment]\n' "$project"
  n=0
  while IFS='=' read -r key value; do
    case "$key" in
      MJ_WS_HOST) value=sim.example ;;
      MJ_WS_PORT) value=31242 ;;
      SERVE_PORT) value="tcp://127.0.0.1:$port" ;;
    esac
    expected+=("$key=$value")
    python3 -c 'import json,sys; print(f"env_{sys.argv[1]} = {json.dumps(sys.argv[2])}")' "$((++n))" "$key=$value"
  done <<< "$environment"
} > setup.local.toml

./script/setup.sh apply
# Use the image name resolved by the same setup wrapper used for deployment.
image="$(sed -n 's/^DOCKER_HUB_USER=//p' .env.generated)/$(sed -n 's/^IMAGE_NAME=//p' .env.generated):runtime"
[[ "$image" == */"$project":runtime ]]
docker build --target runtime --label owner=mujoco_web_viewer --tag "$image" .
started=1
./script/run.sh -t runtime -d
cid="$(project_containers)"
[[ -n "$cid" ]]
for attempt in {1..30}; do
  if curl -fsS --max-time 2 "http://127.0.0.1:$port/" > actual-index; then break; fi
  sleep 1
done
[[ "$(docker inspect -f '{{.State.Status}} {{.RestartCount}}' "$cid")" == 'running 0' ]]
docker exec "$cid" cat /app/dist/index.html | cmp - actual-index
docker exec -i "$cid" node --input-type=module < test/e2e/serve.mjs
actual="$(docker exec "$cid" env)"
for pair in "${expected[@]}"; do grep -Fxq -- "$pair" <<< "$actual"; done
docker exec -i "$cid" bash -s < script/ci/serve_parentage.sh
docker stop --timeout 9 "$cid" >/dev/null
[[ "$(docker inspect -f '{{.State.Status}} {{.State.ExitCode}}' "$cid")" =~ ^exited\ (0|143)$ ]]
echo 'Runtime deployment served the viewer with unchanged environment and stopped on SIGTERM'
