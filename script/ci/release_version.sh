#!/usr/bin/env bash
set -euo pipefail

tag="${GITHUB_REF_NAME-}"
pattern='^v[0-9]+\.[0-9]+\.[0-9]+(-[[:alnum:]]+([[:alnum:].-]*[[:alnum:]])?)?$'
export LC_ALL=C
if [[ ! "$tag" =~ $pattern || "${#tag}" -gt 129 ]]; then
  echo 'Expected a release tag vMAJOR.MINOR.PATCH[-PRERELEASE]' >&2
  exit 1
fi
printf '%s\n' "${tag#v}"
