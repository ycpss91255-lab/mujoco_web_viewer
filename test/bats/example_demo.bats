#!/usr/bin/env bats

@test "embedded example ships its own stage and localized setup instructions" {
  grep -Eq '^FROM .* AS example$' Dockerfile
  for doc in README.md README.zh-TW.md README.zh-CN.md README.ja.md; do
    test -s "examples/embedded-site-demo/$doc"
  done
}
