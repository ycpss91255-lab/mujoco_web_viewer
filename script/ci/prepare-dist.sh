#!/usr/bin/env bash
set -euo pipefail

dist="$1"
templates="$2"
mkdir -p "$templates"
for bundle in "$dist/assets/"*.js; do
  if grep -q '__MJ_VIEWER_HOST__' "$bundle"; then
    grep -q '__MJ_VIEWER_PORT__' "$bundle"
    grep -q '__MJ_VIEWER_AUTH_KEY__' "$bundle"
    cp -- "$bundle" "$templates/${bundle##*/}.tmpl"
  fi
done
compgen -G "$templates/*.js.tmpl" >/dev/null
