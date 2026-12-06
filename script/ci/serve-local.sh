#!/usr/bin/env bash
set -euo pipefail
export VIEWER_APP_DIR="${1:?Expected a temporary runtime directory}"
cp -R apps/scene-only/dist "$VIEWER_APP_DIR/dist"
bash script/ci/prepare-dist.sh "$VIEWER_APP_DIR/dist" "$VIEWER_APP_DIR/templates"
mkdir -p "$VIEWER_APP_DIR/script"
cp script/read-host-config.mjs "$VIEWER_APP_DIR/script/"
source script/entrypoint.sh
exec node node_modules/serve/build/main.js --config "$PWD/config/serve.json" \
  --no-port-switching --listen "$SERVE_PORT" "$VIEWER_APP_DIR/dist"
