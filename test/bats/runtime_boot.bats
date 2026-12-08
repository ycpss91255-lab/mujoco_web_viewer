#!/usr/bin/env bats

@test "deployment smoke requires every committed environment default" {
  run bash script/ci/runtime_boot_smoke.sh --print-expected-env
  [ "$status" -eq 0 ]
  [[ "$output" == *MJ_WS_HOST=127.0.0.1* ]]
  [[ "$output" == *MJ_WS_PORT=9010* ]]
  [[ "$output" == *SERVE_PORT=5174* ]]
  for variable in MJ_WS_HOST MJ_WS_PORT SERVE_PORT; do
    sed "/$variable=/d" setup.toml > "$BATS_TEST_TMPDIR/setup.toml"
    run env RUNTIME_BOOT_REPO_ROOT="$BATS_TEST_TMPDIR" bash script/ci/runtime_boot_smoke.sh
    [ "$status" -eq 1 ]
    [[ "$output" == *"Missing setup.toml environment: $variable"* ]]
  done
}
