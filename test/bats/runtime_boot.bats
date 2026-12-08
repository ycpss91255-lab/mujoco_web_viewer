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

@test "deployment smoke removes its container when launch fails after creation" {
  repo="$BATS_TEST_TMPDIR/repo"
  bin="$BATS_TEST_TMPDIR/bin"
  mkdir -p "$repo/script" "$bin"
  cp setup.toml "$repo/"
  cat > "$repo/script/setup.sh" <<'SH'
#!/usr/bin/env bash
printf 'DOCKER_HUB_USER=local\nIMAGE_NAME=%s\n' "${PWD##*/}" > .env.generated
SH
  cat > "$repo/script/run.sh" <<'SH'
#!/usr/bin/env bash
touch "$BOOT_FIXTURE_CONTAINER"
exit 9
SH
  cat > "$bin/docker" <<'SH'
#!/usr/bin/env bash
case "$1 $2" in
  'ps -aq')
    [[ "$*" == *label=com.docker.compose.project=mj-boot-* ]] || exit 2
    if [[ -f "$BOOT_FIXTURE_CONTAINER" ]]; then echo owned-fixture; fi ;;
  'rm -f')
    [[ "$3" == owned-fixture ]] || exit 2
    rm "$BOOT_FIXTURE_CONTAINER" ;;
  'build --target'|'image rm') exit 0 ;;
  *) exit 2 ;;
esac
SH
  chmod +x "$repo/script/"*.sh "$bin/docker"
  git -C "$repo" init -q
  git -C "$repo" add .
  export BOOT_FIXTURE_CONTAINER="$BATS_TEST_TMPDIR/container"
  run env PATH="$bin:$PATH" RUNTIME_BOOT_REPO_ROOT="$repo" bash script/ci/runtime_boot_smoke.sh
  [ "$status" -eq 9 ]
  [ ! -e "$BOOT_FIXTURE_CONTAINER" ]
}
