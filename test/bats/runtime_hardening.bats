#!/usr/bin/env bats

@test "runtime utility check rejects a tool reinstalled on PATH" {
  run bash script/ci/runtime-tools.sh
  [ "$status" -eq 1 ]
  [[ "$output" == *"Unexpected runtime tool: npm"* ]]
}

@test "serve parentage rejects a shell without a Node serve child" {
  run bash script/ci/serve_parentage.sh "$$"
  [ "$status" -eq 1 ]
  [[ "$output" == *"Expected a direct Node serve child"* ]]
}
