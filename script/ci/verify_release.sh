#!/usr/bin/env bash
set -euo pipefail
version="$(bash "$(dirname "${BASH_SOURCE[0]}")/release_version.sh")"
tag="v$version"
target="$(git rev-parse --verify "refs/tags/$tag^{commit}")"
if [[ "$target" != "$GITHUB_SHA" ]]; then
  echo "Tag $tag does not match the checked-out commit" >&2
  exit 1
fi
if ! git merge-base --is-ancestor "$target" refs/remotes/origin/main; then
  echo "Tag $tag is not reachable from origin/main" >&2
  exit 1
fi
if [[ "$GITHUB_EVENT_NAME" == workflow_dispatch ]] && ! gh release view "$tag" >/dev/null; then
  echo "An existing Release for $tag is required for manual publishing" >&2
  exit 1
fi
printf '%s\n' "$version"
