#!/usr/bin/env bash
set -euo pipefail
report="$(mktemp -d)"
trap 'rm -rf -- "$report"' EXIT
kcov --include-path="$PWD/script/entrypoint.sh,$PWD/script/ci" \
  "$report" /opt/bats/bin/bats test/bats
python3 script/ci/check_shell_coverage.py "$report/bats/cobertura.xml"
