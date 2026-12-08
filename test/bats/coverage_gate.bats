#!/usr/bin/env bats

@test "the shell coverage gate rejects incomplete and empty reports" {
  for entries in '<coverage lines-covered="1" lines-valid="10"/>' '<coverage lines-covered="0" lines-valid="0"/>'; do
    echo "$entries" > "$BATS_TEST_TMPDIR/cobertura.xml"
    run python3 script/ci/check_shell_coverage.py "$BATS_TEST_TMPDIR/cobertura.xml"
    [ "$status" -eq 1 ]
    [[ "$output" == *"Shell coverage below"* ]]
  done
  echo '<coverage lines-covered="8" lines-valid="10"/>' > "$BATS_TEST_TMPDIR/cobertura.xml"
  run python3 script/ci/check_shell_coverage.py "$BATS_TEST_TMPDIR/cobertura.xml"
  [ "$status" -eq 0 ]
  grep -q '^FROM .* AS kcov-builder' Dockerfile
  grep -q 'RUN bash script/ci/shell-coverage.sh' Dockerfile
}

@test "shell release helpers reject invalid versions and failed check results" {
  run env GITHUB_REF_NAME=v0.1.0 bash script/ci/release_version.sh
  [ "$status" -eq 0 ]
  [ "$output" = 0.1.0 ]
  run env GITHUB_REF_NAME=main bash script/ci/release_version.sh
  [ "$status" -eq 1 ]
  run bash script/ci/rollup.sh success success success success failure
  [ "$status" -eq 1 ]
  [[ "$output" == *"verify-tag-on-main=failure"* ]]
}
