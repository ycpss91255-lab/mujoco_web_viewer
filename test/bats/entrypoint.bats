#!/usr/bin/env bats

setup() {
  export VIEWER_APP_DIR="$BATS_TEST_TMPDIR/app"
  export VIEWER_HOST_CONFIG="$BATS_TEST_TMPDIR/host.yaml"
  unset MJ_WS_HOST MJ_WS_PORT MJ_WS_AUTH_KEY SERVE_PORT
  mkdir -p "$VIEWER_APP_DIR"/{templates,dist/assets,script}
  cp script/read-host-config.mjs "$VIEWER_APP_DIR/script/"
  ln -s "$PWD/node_modules" "$VIEWER_APP_DIR/node_modules"
  echo '__MJ_VIEWER_HOST__ __MJ_VIEWER_PORT__ __MJ_VIEWER_AUTH_KEY__' > "$VIEWER_APP_DIR/templates/main.js.tmpl"
}

@test "entrypoint defaults to 5174 and renders again from the pristine bundle" {
  run bash -ec 'source script/entrypoint.sh; echo "$SERVE_PORT"'
  [ "$status" -eq 0 ]
  [ "$output" = 5174 ]
  [ "$(cat "$VIEWER_APP_DIR/dist/assets/main.js")" = "127.0.0.1 9010 " ]
  run env MJ_WS_HOST=sim.example MJ_WS_PORT=12 MJ_WS_AUTH_KEY=second SERVE_PORT=tcp://127.0.0.1:34567 bash -eu script/entrypoint.sh
  [ "$status" -eq 0 ]
  [ "$(cat "$VIEWER_APP_DIR/dist/assets/main.js")" = "sim.example 12 second" ]
}

@test "empty MJ_WS_HOST uses loopback and preserves the configured port" {
  run env MJ_WS_HOST= MJ_WS_PORT=9020 bash -eu script/entrypoint.sh
  [ "$status" -eq 0 ]
  [ "$(cat "$VIEWER_APP_DIR/dist/assets/main.js")" = "127.0.0.1 9020 " ]
}

@test "empty MJ_WS_PORT uses 9010 and preserves the configured host" {
  run env MJ_WS_HOST=sim.example MJ_WS_PORT= bash -eu script/entrypoint.sh
  [ "$status" -eq 0 ]
  [ "$(cat "$VIEWER_APP_DIR/dist/assets/main.js")" = "sim.example 9010 " ]
}

@test "empty WebSocket settings render the defaults with an empty key" {
  run env MJ_WS_HOST= MJ_WS_PORT= MJ_WS_AUTH_KEY= bash -eu script/entrypoint.sh
  [ "$status" -eq 0 ]
  [ "$(cat "$VIEWER_APP_DIR/dist/assets/main.js")" = "127.0.0.1 9010 " ]
}

@test "entrypoint rejects malformed settings and names unsupported transports" {
  for setting in MJ_WS_HOST=bad/host MJ_WS_PORT=65536 MJ_WS_AUTH_KEY=bad/key SERVE_PORT=0 SERVE_PORT=tcp://127.0.0.1:65536; do
    run env "$setting" bash -eu script/entrypoint.sh
    [ "$status" -eq 1 ]
    [[ "$output" == *"invalid ${setting%%=*}"* ]]
  done
  for scheme in unix pipe; do
    run env "SERVE_PORT=$scheme:/x" bash -eu script/entrypoint.sh
    [ "$status" -eq 1 ]
    [[ "$output" == *"$scheme"* ]]
  done
}

@test "network.public_ip takes precedence and a column-zero key is refused" {
  printf 'network:\n  public_ip: 192.0.2.20\n' > "$VIEWER_HOST_CONFIG"
  run env MJ_WS_HOST=ignored.example bash -eu script/entrypoint.sh
  [ "$status" -eq 0 ]
  [[ "$(cat "$VIEWER_APP_DIR/dist/assets/main.js")" == "192.0.2.20 9010 "* ]]
  printf 'public_ip: 192.0.2.20\n' > "$VIEWER_HOST_CONFIG"
  run bash -eu script/entrypoint.sh
  [ "$status" -eq 1 ]
  [[ "$output" == *"invalid host configuration"* ]]
}
