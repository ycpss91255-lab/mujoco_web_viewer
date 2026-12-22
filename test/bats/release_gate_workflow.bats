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
  [[ "$output" == *"[$1]"${2:+" $2"}* ]]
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
  reject gate-steps
  mutate 'rollup.sh "$ATTRIBUTION" "$DOCKER_BUILD" "$CHROMIUM" "$BOOT" "$TAG"' 'rollup.sh "$ATTRIBUTION" "$DOCKER_BUILD" "$CHROMIUM" "$BOOT" "$TAG" || true'
  reject gate-steps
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

@test "new jobs with publishing signals need rollup" {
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
  reject gate-steps
}

@test "the picture driver runs unconditionally with bash pipefail" {
  mutate '  chromium-e2e:' $'  chromium-e2e:\n    if: false'
  reject gate-if
  mutate '      - name: Render the streamed model in Chromium using software WebGL' $'      - "if": false\n        name: Render the streamed model in Chromium using software WebGL'
  reject gate-steps
  mutate "jobs:" $'defaults: {run: {working-directory: simulator}}\njobs:'
  reject driver
  mutate 'shell: bash' 'shell: sh'
  reject gate-steps
  mutate 'run: bash script/ci/real-stream-container.sh' 'run: echo script/ci/real-stream-container.sh'
  reject gate-steps
  mutate 'tee "$RUNNER_TEMP/viewer-e2e.log"' 'tee "$RUNNER_TEMP/viewer-e2e.log" || true'
  reject gate-steps
}

@test "tag filters admit stable releases and release candidates" {
  mutate "tags: ['v[0-9]+.[0-9]+.[0-9]+', 'v[0-9]+.[0-9]+.[0-9]+-*']" "tags: ['v[0-9].[0-9]']"
  reject tag-globs
  mutate "'v[0-9]+.[0-9]+.[0-9]+-*'" "'no-candidate'"
  reject tag-globs
  mutate "'v[0-9]+.[0-9]+.[0-9]+-*'" "'!v[0-9]+.[0-9]+.[0-9]+-*'"
  reject tag-globs
}

@test "added steps cannot rewrite a gate driver or run an unpinned action" {
  local step
  for step in "run: cd script/ci && printf 'exit 0' > real-stream-container.sh" \
    "run: sed -i '2i exit 0' script/ci/real-stream-*.sh" \
    'uses: some/evil-action@v1'; do
    mutate '      - run: npm ci' "      - $step"$'\n      - run: npm ci'
    reject gate-steps
  done
  mutate '      - name: Require all verification checks' \
    $'      - run: cd script/ci && echo "exit 0" > rollup.sh\n      - name: Require all verification checks'
  reject gate-steps
}

@test "jobs outside the gate chain require rollup regardless of publishing mechanism" {
  local body
  for body in \
    '    steps: [{uses: ncipollo/release-action@v1}]' \
    '    steps: [{run: gh api -X POST repos/o/r/releases}]' \
    '    steps: [{run: docker buildx bake --push}]' \
    '    steps: [{run: docker build --push .}]' \
    '    steps: [{uses: docker/build-push-action@v7, with: {outputs: "type=registry"}}]' \
    '    steps: [{run: skopeo copy image docker://ghcr.io/ycpss91255-lab/image}]' \
    '    steps: [{run: "d=docker; $d push image"}]' \
    $'    permissions: {id-token: write}\n    steps: [{uses: pypa/gh-action-pypi-publish@release/v1}]' \
    $'    uses: owner/repo/.github/workflows/promote.yaml@v1\n    secrets: inherit'; do
    local runner='    runs-on: ubuntu-latest'
    [[ "$body" != *'    uses: owner/'* ]] || runner=''
    mutate 'jobs:' $'jobs:\n  new-publisher:\n'"$runner"$'\n'"$body"
    reject publisher-needs
    [[ "$output" == *new-publisher* ]]
  done
}

@test "a new job may use implicit rollup success but cannot override it" {
  local job=$'jobs:\n  new-job:\n    needs: ci-rollup\n    runs-on: ubuntu-latest\n    steps: [{run: echo ready}]'
  mutate 'jobs:' "$job"
  run python3 "$checker" "$changed"
  [ "$status" -eq 0 ]
  mutate 'jobs:' "$job"$'\n    if: CaNcElLeD() || success()'
  reject publisher-if
}

@test "runtime boot cannot mask failure with a successful fallback" {
  local command='run: bash script/ci/runtime_boot_smoke.sh'
  mutate "$command" "$command || exit 0"
  reject gate-steps
  mutate "$command" "$command || echo skipped"
  reject gate-steps
}

@test "other prerequisite jobs cannot gain publishing steps or write permissions" {
  mutate '      - name: Check commit attribution' $'      - uses: ncipollo/release-action@v1\n      - name: Check commit attribution'
  reject gate-steps
  mutate $'  call-docker-build:\n    permissions:\n      contents: read' $'  call-docker-build:\n    permissions:\n      contents: write'
  reject gate-job
}

@test "mutating gh api calls identify the publishing gate job" {
  local flags
  for flags in '-X POST' '-XPOST' '--method POST' '--METHOD=put' '--method PaTcH' \
    $'--method \\\n          DELETE' '-f name=value' '-F draft=true' '-fname=value' \
    '--field draft=true' '--raw-field=name=value' '--input payload.json' \
    '-iXPOST' '-if k=v' '-iF k=v' '-iX POST'; do
    mutate '      - name: Check commit attribution' \
      $'      - run: |\n          gh api repos/o/r/releases '"$flags"$'\n      - name: Check commit attribution'
    reject publisher-needs commit-attribution
  done
}

@test "read-only gh api calls can run without rollup" {
  local flags
  for flags in '' '-X GET' '--method=GET -f per_page=1' '--method HEAD' \
    '-iXGET -if per_page=1' '-iH X-Test:example'; do
    mutate 'jobs:' $'jobs:\n  api-reader:\n    runs-on: ubuntu-latest\n    permissions: {contents: read}\n    env: {LANG: C}\n    steps:\n      - run: gh api repos/o/r/releases '"$flags"
    run python3 "$checker" "$changed"
    [ "$status" -eq 0 ]
  done
}

@test "combined gh api short flags cannot bypass rollup on a new job" {
  local flags
  for flags in '-iXPOST' '-if k=v' '-iF k=v'; do
    mutate 'jobs:' $'jobs:\n  api-writer:\n    runs-on: ubuntu-latest\n    steps:\n      - run: gh api repos/o/r/releases '"$flags"
    reject publisher-needs api-writer
  done
}

@test "gh api jobs with containers or unsafe environment require rollup" {
  local setting
  for setting in '    container: example/image' '    services: {db: {image: example/image}}' \
    '    env: {TOKEN: "${{ secrets.X }}"}' '    env: {GH_TOKEN: custom}' \
    '    env: {BASH_ENV: setup.sh}' '    env: {ENV: setup.sh}' \
    '    env: {PATH: custom}' '    env: {LD_PRELOAD: custom}'; do
    mutate 'jobs:' $'jobs:\n  api-reader:\n    runs-on: ubuntu-latest\n'"$setting"$'\n    steps:\n      - run: gh api repos/o/r/releases'
    reject publisher-needs api-reader
  done
}

@test "gh api jobs with unsafe step or workflow configuration require rollup" {
  mutate 'jobs:' $'jobs:\n  api-reader:\n    runs-on: ubuntu-latest\n    steps:\n      - env: {TOKEN: "${{ secrets.X }}"}\n        run: gh api repos/o/r/releases'
  reject publisher-needs api-reader
  mutate 'jobs:' $'env: {GH_HOST: example.invalid}\njobs:\n  api-reader:\n    runs-on: ubuntu-latest\n    steps:\n      - run: gh api repos/o/r/releases'
  reject publisher-needs api-reader
  mutate 'jobs:' $'defaults: {run: {shell: custom}}\njobs:\n  api-reader:\n    runs-on: ubuntu-latest\n    steps:\n      - run: gh api repos/o/r/releases'
  reject publisher-needs api-reader
}

@test "privileged reusable workflow calls identify the publishing gate job" {
  local use access original
  original=$(sed -n '/^  call-docker-build:$/,+3p' "$workflow")
  for use in './.github/workflows/worker.yml' 'owner/repo/.github/workflows/worker.yaml@v1'; do
    for access in '    secrets: inherit' '    secrets: {token: "${{ secrets.WORKER_TOKEN }}"}' \
      '    permissions: write-all' '    permissions: {contents: write}'; do
      mutate "$original" $'  call-docker-build:\n'"$access"$'\n    uses: '"$use"
      reject publisher-needs call-docker-build
    done
  done
}

@test "unprivileged reusable workflow calls can run without rollup" {
  local use permissions
  for use in './.github/workflows/reader.yaml' 'owner/repo/.github/workflows/reader.yml@refs/heads/main'; do
    for permissions in 'contents: read' ''; do
      mutate 'jobs:' $'jobs:\n  reusable-reader:\n    uses: '"$use"$'\n    secrets: {}\n    permissions: {'"$permissions"'}'
      run python3 "$checker" "$changed"
      [ "$status" -eq 0 ]
    done
  done
}

@test "reusable workflow calls inherit explicit workflow write permissions" {
  mutate 'jobs:' $'permissions: {contents: write}\njobs:\n  inherited-writer:\n    uses: ./.github/workflows/worker.yaml\n  limited-reader:\n    uses: ./.github/workflows/reader.yaml\n    permissions: read-all'
  reject publisher-needs inherited-writer
  [[ "$output" != *limited-reader* ]]
}
