#!/usr/bin/env bats

setup() {
  workflow=.github/workflows/main.yaml
  checker=script/ci/check_release_gates.py
  changed="$BATS_TEST_TMPDIR/main.yaml"
}

mutate() {
  python3 - "$workflow" "$changed" "$1" "$2" <<'PY'
from pathlib import Path
import sys

source, target, before, after = sys.argv[1:]
text = Path(source).read_text()
if text.count(before) != 1 or before == after:
    sys.exit(f"mutation requires exactly one edit: {before!r}")
Path(target).write_text(text.replace(before, after, 1))
PY
}

reject() {
  run python3 "$checker" "$changed"
  [ "$status" -eq 1 ]
  [[ "$output" == *"[$1]"* ]]
}

@test "the checked-in workflow enforces release gates" {
  run python3 "$checker" "$workflow"
  [ "$status" -eq 0 ]
}

@test "unreadable and invalid workflows return exit 2" {
  run python3 "$checker" "$changed"
  [ "$status" -eq 2 ]
  [[ "$output" == *"cannot verify"* ]]
  for invalid in 'jobs: [' 'jobs: {}' $'jobs: {}\njobs: {}'; do
    printf '%s\n' "$invalid" > "$changed"
    run python3 "$checker" "$changed"
    [ "$status" -eq 2 ]
  done
}

@test "a mutation that misses its target fails" {
  run mutate 'no such workflow line' ''
  [ "$status" -ne 0 ]
  [ ! -e "$changed" ]
}

@test "every rollup dependency is an actual needs member" {
  local job needs='needs: [commit-attribution, call-docker-build, chromium-e2e, runtime-boot, verify-tag-on-main]'
  for job in commit-attribution call-docker-build chromium-e2e runtime-boot verify-tag-on-main; do
    mutate "$needs" "${needs/$job/$job-decoy}"
    reject rollup-needs
  done
}

@test "rollup must run after failures and check the actual dependency results" {
  mutate 'if: always()' 'if: success()'
  reject rollup-if
  mutate 'needs.chromium-e2e.result' "'success'"
  reject driver
  mutate 'rollup.sh "$ATTRIBUTION" "$DOCKER_BUILD" "$CHROMIUM" "$BOOT" "$TAG"' 'rollup.sh "$ATTRIBUTION" "$DOCKER_BUILD" "$CHROMIUM" "$BOOT" "$TAG" || true'
  reject driver
}

@test "both known publishers must need rollup" {
  mutate "  call-release:" "  old-call-release:"
  reject missing-job
  mutate 'needs: [ci-rollup]' 'needs: [ci-rollup-decoy]'
  reject publisher-needs
  mutate 'needs: [ci-rollup, call-release, runtime-boot, verify-tag-on-main]' 'needs: [call-release, runtime-boot, verify-tag-on-main]'
  reject publisher-needs
}

@test "implicit publisher success cannot be replaced by a status override" {
  mutate "if: github.ref_type == 'tag' && github.event_name == 'push'" "if: AlWaYs() && github.ref_type == 'tag' && github.event_name == 'push'"
  reject publisher-if
  mutate '!cancelled() && github.ref_type' 'ALWAYS() && github.ref_type'
  reject publisher-if
}

@test "explicit publisher success must be a mandatory conjunct" {
  mutate "needs.ci-rollup.result == 'success' &&" "needs.ci-rollup.result == 'success' ||"
  reject publisher-if
  mutate "needs.ci-rollup.result == 'success' &&" "(needs.ci-rollup.result == 'success' || github.actor == '(') &&"
  reject publisher-if
  mutate "needs.ci-rollup.result == 'success' &&" "NEEDS.CI-ROLLUP.RESULT == 'SUCCESS' &&"
  run python3 "$checker" "$changed"
  [ "$status" -eq 0 ]
}

@test "new publishing jobs are derived from workflow signals" {
  local body
  for body in $'    permissions: {packages: write}\n    steps: [{run: echo publish}]' \
    '    uses: owner/base/.github/workflows/release-worker.yaml@v1' \
    '    steps: [{uses: docker/build-push-action@v7, with: {push: true}}]' \
    '    steps: [{run: docker push image}]'; do
    mutate 'jobs:' $'jobs:\n  new-publisher:\n    runs-on: ubuntu-latest\n'"$body"
    reject publisher-needs
    [[ "$output" == *new-publisher* ]]
  done
}

@test "gate jobs and work steps cannot ignore failure" {
  mutate '  chromium-e2e:' $'  chromium-e2e:\n    continue-on-error: true'
  reject continue-on-error
  mutate '      - name: Render the streamed model in Chromium using software WebGL' $'      - continue-on-error: true\n        name: Render the streamed model in Chromium using software WebGL'
  reject continue-on-error
  mutate 'run: bash script/ci/runtime_boot_smoke.sh' 'run: bash script/ci/runtime_boot_smoke.sh || true'
  reject shell-mask
}

@test "the picture driver runs unconditionally with bash pipefail" {
  mutate '  chromium-e2e:' $'  chromium-e2e:\n    if: false'
  reject gate-if
  mutate '      - name: Render the streamed model in Chromium using software WebGL' $'      - "if": false\n        name: Render the streamed model in Chromium using software WebGL'
  reject driver
  mutate "jobs:" $'defaults: {run: {working-directory: simulator}}\njobs:'
  reject driver
  mutate 'shell: bash' 'shell: sh'
  reject driver
  mutate 'run: bash script/ci/real-stream-container.sh' 'run: echo script/ci/real-stream-container.sh'
  reject driver
  mutate 'tee "$RUNNER_TEMP/viewer-e2e.log"' 'tee "$RUNNER_TEMP/viewer-e2e.log" || true'
  reject driver
}

@test "tag filters admit stable releases and release candidates" {
  mutate "tags: ['v[0-9]+.[0-9]+.[0-9]+', 'v[0-9]+.[0-9]+.[0-9]+-*']" "tags: ['v[0-9].[0-9]']"
  reject tag-globs
  mutate "'v[0-9]+.[0-9]+.[0-9]+-*'" "'no-candidate'"
  reject tag-globs
  mutate "'v[0-9]+.[0-9]+.[0-9]+-*'" "'!v[0-9]+.[0-9]+.[0-9]+-*'"
  reject tag-globs
}
