#!/usr/bin/env bash
# Sourced by base's entrypoint before it starts the static server.

viewer_fail() {
  echo "entrypoint: invalid $1" >&2
  exit 1
}

viewer_port_valid() {
  [[ "$1" =~ ^[1-9][0-9]{0,4}$ ]] && (( $1 <= 65535 ))
}

viewer_render() {
  local LC_ALL=C
  local app_dir="${VIEWER_APP_DIR:-/app}"
  local host_config="${VIEWER_HOST_CONFIG:-/etc/host.yaml}"
  local host="${MJ_WS_HOST:-127.0.0.1}" port="${MJ_WS_PORT:-9010}"
  local auth="${MJ_WS_AUTH_KEY-}" host_override template output
  local -a templates

  if [[ -e "$host_config" || -L "$host_config" ]]; then
    host_override="$(node "$app_dir/script/read-host-config.mjs" "$host_config")" ||
      viewer_fail "host configuration"
    if [[ -n "$host_override" ]]; then
      host="$host_override"
    fi
  fi

  [[ "$host" =~ ^[A-Za-z0-9.-]+$ ]] || viewer_fail MJ_WS_HOST
  viewer_port_valid "$port" || viewer_fail MJ_WS_PORT
  [[ "$auth" =~ ^[A-Za-z0-9._~-]{0,256}$ ]] || viewer_fail MJ_WS_AUTH_KEY

  if [[ "${VIEWER_EXAMPLE:-0}" == 1 ]]; then
    export SERVE_PORT="${EXAMPLE_PORT-8080}"
  fi
  export SERVE_PORT="${SERVE_PORT-5174}"
  case "$SERVE_PORT" in
    unix:*) viewer_fail "SERVE_PORT (unix: sockets are unsupported)" ;;
    pipe:*) viewer_fail "SERVE_PORT (pipe: sockets are unsupported)" ;;
  esac
  if [[ "$SERVE_PORT" =~ ^tcp://[A-Za-z0-9.-]+:([0-9]+)$ ]]; then
    viewer_port_valid "${BASH_REMATCH[1]}" || viewer_fail SERVE_PORT
  else
    viewer_port_valid "$SERVE_PORT" || viewer_fail SERVE_PORT
  fi

  templates=("$app_dir/templates/"*.js.tmpl)
  [[ -f "${templates[0]}" ]] || viewer_fail "bundle templates (missing *.js.tmpl)"
  for template in "${templates[@]}"; do
    output="${template##*/}"
    output="$app_dir/dist/assets/${output%.tmpl}"
    sed -e "s/__MJ_VIEWER_HOST__/$host/g" \
        -e "s/__MJ_VIEWER_PORT__/$port/g" \
        -e "s/__MJ_VIEWER_AUTH_KEY__/$auth/g" "$template" > "$output.rendering"
    mv -f -- "$output.rendering" "$output"
  done
}

viewer_render
