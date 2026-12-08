setup() {
  checker="$BATS_TEST_DIRNAME/../../script/ci/check_local_identifiers.py"
  account=privateaccount
  group=privategroup
  scratch_id=123
  cd "$BATS_TEST_TMPDIR"
  git init -q
}

@test "local identifier check accepts placeholders and excludes vendored files" {
  mkdir .base
  printf '%s\n' 'USER=user (1000:1000)' 'user : alice (uid=1000) group=bob' \
    '/home/runner/work' 'local/viewer:runtime' 'ghcr.io/ycpss91255-lab/viewer:runtime' \
    'docker.io/library/node:24' 'core.cyc-nuc-002' > clean.log
  printf '%s\n' "/home/$account" > .base/vendor.log
  git add .
  run python3 "$checker"
  [ "$status" -eq 0 ] || { printf '%s\n' "$output"; return 1; }
}

@test "local identifier check rejects private paths, image namespaces and log identities" {
  printf '%s\n' "/tmp/claude-$scratch_id/task" "/home/$account/project" \
    "$account/viewer:runtime" "docker.io/$account/viewer" \
    "USER=$account (1000:1000)" "user : $account (uid=1000) group=$group" \
    "\${USER_NAME} = $account" "\${USER_GROUP} = $group" \
    "docker compose -p $account-mujoco up" "Container $account-viewer Started" > 'private evidence.log'
  git add .
  run python3 "$checker"
  [ "$status" -eq 1 ] || { printf '%s\n' "$output"; return 1; }
  for line in {1..10}; do
    [[ "$output" == *"private evidence.log:$line: "* ]] || return 1
  done
  [[ "$output" != *privateaccount* ]]
}

@test "local identifier check fails when a tracked file cannot be read" {
  touch missing.log
  git add missing.log
  rm missing.log
  run python3 "$checker"
  [ "$status" -eq 2 ] || { printf '%s\n' "$output"; return 1; }
  [[ "$output" == *missing.log* ]]
}
