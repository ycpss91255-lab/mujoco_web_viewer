# R11 independent verification of mujoco_web_viewer

Target revision [`5542927214cbb1dc865a4fa76a0af8de99fc905c`](https://github.com/ycpss91255-lab/mujoco_web_viewer/commit/5542927214cbb1dc865a4fa76a0af8de99fc905c). Reference revision [`364b39af9ab3d3aef08a42364c202cf1cfeb9547`](https://github.com/ycpss91255-lab/omniverse_web_viewer/commit/364b39af9ab3d3aef08a42364c202cf1cfeb9547) in `omniverse_web_viewer`.

PRESENT means demonstrated in this round. PARTIAL covers a reduced counterpart or one identified by source inspection with execution pending. MISSING means the audited surface has no identified counterpart. N/A gives the reason the reference behavior does not transfer.

## Cross-repository summary

Both simulator main checkouts built their stream stages on core.cyc-nuc-003 and both published RC1 viewers rendered moving pendulums. Both loaded camera_bot and warehouse_pushback. The Gazebo probe captured the transition from connected to rendered. The MuJoCo example canvases were stable after settling during the short capture. Warehouse interaction and sensor parity remain partial.
A-212, B-218, D1, planar drive and loaded precision passed their target law checks on both engines. The μ=1 Coulomb slide-law check is N/A because tipping can occur. A-212 high-stiffness sag diverged from Isaac, B-218 lacks an Isaac pitch comparison, and D1 contact-only back-off is unavailable on a like-for-like Isaac lane. Planar tracking has no timed Isaac trace. Load precision agreed to within 0.5% at both gains.
All 33 linked law-video entries reported a nominal 60 fps. Gazebo D1-viz retained 92 of 300 frames under duplicate filtering. The two #209 clips intentionally hold a static scene. FPS metadata and duplicate filtering leave exact simulation-clock alignment open where matching telemetry is absent.
P1. Add per-example state and canvas checks for the pinned viewer image and an actuation test for warehouse_pushback. P2. Capture aligned Isaac B-218 pitch, D1 loaded/unloaded traces, and a timed planar trajectory. P3. Put a closing issue reference and evidence checklist in each PR.

## Viewer mapping

| Reference behavior | Target |
| --- | --- |
| Lean static/runtime and automatic fullscreen | PRESENT · published runtime served rendered pendulum and two YAML examples |
| Producer-neutral Kit apps, NVIDIA stream-core, WebRTC signaling/media | N/A · protocol is engine-specific. Gazebo publishes scene/state, MuJoCo publishes assets and state for WASM reconstruction. |
| Published tag, matching release, amd64, arm64 | PARTIAL · RC1 pulled and ran on amd64. Release pairing and other architectures not exercised. |
| Lean devel/runtime/example/runtime-test/e2e-test layout | PARTIAL · stages exist and published runtime ran. Standalone example gate not run. |
| Environment injection, invalid values, env/default precedence | PARTIAL · target runtime receives producer URL settings; invalid value and restart cases untested. |
| Host YAML public IP and per-instance env ports | PARTIAL · loopback config exercised. Remote bind and separate traffic isolation untested. |
| SERVE_PORT port vs tcp:// bind endpoint | PARTIAL · default HTTP port exercised. Validate explicit bind interface with negative cases. |
| One client per Kit, no Firefox support | N/A · Kit/WebRTC-specific restrictions. Target concurrency and Firefox support need their own test. |
| Embedded viewer demo and iframe composition | PARTIAL · example suite documented; multi-iframe case needs runtime testing. |
| Connection, no frame, stale frame, reconnect, source loss, console | PARTIAL · successful connect and rendered frame shown. Timed stall, reconnect and source-loss cases not exercised. |
| Smoke/actual producer release gate, runtime SIGTERM parentage | PARTIAL · target has workflow/tests. This run verified actual producer and viewer on RC1 via simulator hook. |

| Reference setup/env key | Target counterpart |
| --- | --- |
| SIGNALING_SERVER | PARTIAL · MJ_WS_HOST |
| SIGNALING_PORT | PARTIAL · MJ_WS_PORT |
| MEDIA_PORT | N/A · no WebRTC media negotiation |
| SERVE_PORT | PRESENT · runtime on 5174 |
| network.public_ip | PARTIAL · delivered by simulator sidecar configuration |

RC1 on core.cyc-nuc-003. The screenshots show two pendulum poses and the rendered warehouse fixture. Motion is established by comparison of the pendulum frames and the active WebSocket.

![pendulum 1](evidence/r11-codex/pendulum-1.png)

![pendulum 2](evidence/r11-codex/pendulum-2.png)

![warehouse_pushback 2](evidence/r11-codex/warehouse_pushback-2.png)

## Docker layering

| Omniverse reference | Target |
| --- | --- |
| `ARG BASE_IMAGE="ubuntu:24.04"`<br>`ARG TEST_TOOLS_IMAGE="test-tools:local"`<br>`FROM ${BASE_IMAGE} AS sys`<br>`FROM sys AS devel-base`<br>`FROM devel-base AS stream-only-build`<br>`FROM devel-base AS runtime`<br>`FROM devel-base AS devel`<br>`FROM runtime AS runtime-test`<br>`FROM devel-base AS example`<br>`FROM busybox:1.36.1 AS ctx-listing`<br>`FROM ${TEST_TOOLS_IMAGE} AS test-tools-stage`<br>`FROM ${BASE_IMAGE} AS kcov-builder`<br>`FROM devel AS devel-test`<br>`FROM runtime AS e2e-test` | `ARG BASE_IMAGE=node:24-bookworm-slim`<br>`ARG TEST_TOOLS_IMAGE=test-tools:v0.43.0-rc9`<br>`FROM ${TEST_TOOLS_IMAGE} AS test-tools-stage`<br>`FROM ${BASE_IMAGE} AS sys`<br>`FROM sys AS devel-base`<br>`FROM devel-base AS scene-build`<br>`FROM scene-build AS example-build`<br>`FROM sys AS server-deps`<br>`FROM sys AS runtime`<br>`FROM scene-build AS devel`<br>`FROM ${BASE_IMAGE} AS kcov-builder`<br>`FROM devel AS devel-test`<br>`FROM runtime AS runtime-test`<br>`FROM runtime AS e2e-test`<br>`FROM runtime AS example`<br>`FROM e2e-test AS example-test` |

Org `.base` wrappers are vendored. The target uses Node 24 on Debian for its build/runtime chain, with a separate external test-tools stage.

## Recipes and hooks

| Reference recipe or hook | Target |
| --- | --- |
| `just default` | PARTIAL |
| `just base completions` | PARTIAL |
| `just base default` | PARTIAL |
| `just base help` | PARTIAL |
| `just base init` | PARTIAL |
| `just base update` | PARTIAL |
| `just base upgrade` | PARTIAL |
| `just docker build` | PARTIAL |
| `just docker default` | PARTIAL |
| `just docker exec` | PARTIAL |
| `just docker help` | PARTIAL |
| `just docker prune` | PARTIAL |
| `just docker run` | PARTIAL |
| `just docker setup` | PARTIAL |
| `just docker setup-tui` | PARTIAL |
| `just docker start` | PARTIAL |
| `just docker stop` | PARTIAL |
| `just template default` | PARTIAL |
| `just template help` | PARTIAL |
| `just template new` | PARTIAL |
| [`script/hooks/post/build.sh`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/script/hooks/post/build.sh) | PARTIAL · `script/hooks/post/build.sh` |
| [`script/hooks/post/exec.sh`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/script/hooks/post/exec.sh) | PARTIAL · `script/hooks/post/exec.sh` |
| [`script/hooks/post/prune.sh`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/script/hooks/post/prune.sh) | PARTIAL · `script/hooks/post/prune.sh` |
| [`script/hooks/post/run.sh`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/script/hooks/post/run.sh) | PARTIAL · `script/hooks/post/run.sh` |
| [`script/hooks/post/setup.sh`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/script/hooks/post/setup.sh) | PARTIAL · `script/hooks/post/setup.sh` |
| [`script/hooks/post/setup_tui.sh`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/script/hooks/post/setup_tui.sh) | PARTIAL · `script/hooks/post/setup_tui.sh` |
| [`script/hooks/post/stop.sh`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/script/hooks/post/stop.sh) | PARTIAL · `script/hooks/post/stop.sh` |
| [`script/hooks/pre/build.sh`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/script/hooks/pre/build.sh) | PARTIAL · `script/hooks/pre/build.sh` |
| [`script/hooks/pre/exec.sh`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/script/hooks/pre/exec.sh) | PARTIAL · `script/hooks/pre/exec.sh` |
| [`script/hooks/pre/prune.sh`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/script/hooks/pre/prune.sh) | PARTIAL · `script/hooks/pre/prune.sh` |
| [`script/hooks/pre/run.sh`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/script/hooks/pre/run.sh) | PARTIAL · `script/hooks/pre/run.sh` |
| [`script/hooks/pre/setup.sh`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/script/hooks/pre/setup.sh) | PARTIAL · `script/hooks/pre/setup.sh` |
| [`script/hooks/pre/setup_tui.sh`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/script/hooks/pre/setup_tui.sh) | PARTIAL · `script/hooks/pre/setup_tui.sh` |
| [`script/hooks/pre/stop.sh`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/script/hooks/pre/stop.sh) | PARTIAL · `script/hooks/pre/stop.sh` |

## Configuration keys

| Reference setup.toml key | Target |
| --- | --- |
| `image.rules[].rule` | PARTIAL · `image.rules[].rule` |
| `build.target_arch` | PARTIAL · `build.target_arch` |
| `build.network` | PARTIAL · `build.network` |
| `build.args[].key` | PARTIAL · `build.args[].key` |
| `build.args[].value` | PARTIAL · `build.args[].value` |
| `deploy.gpu_mode` | PARTIAL · `deploy.gpu_mode` |
| `deploy.gpu_count` | PARTIAL · `deploy.gpu_count` |
| `deploy.gpu_capabilities` | PARTIAL · `deploy.gpu_capabilities` |
| `deploy.gpu_runtime` | PARTIAL · `deploy.gpu_runtime` |
| `gui.mode` | PARTIAL · `gui.mode` |
| `network.mode` | PARTIAL · `network.mode` |
| `network.ipc` | PARTIAL · `network.ipc` |
| `network.network_name` | PARTIAL · `network.network_name` |
| `network.ports` | PARTIAL · `network.ports` |
| `security.privileged` | PARTIAL · `security.privileged` |
| `security.cap_add` | PARTIAL · `security.cap_add` |
| `security.cap_drop` | PARTIAL · `security.cap_drop` |
| `security.security_opt` | PARTIAL · `security.security_opt` |
| `resources.shm_size` | PARTIAL · `resources.shm_size` |
| `environment.env_1` | PARTIAL · `environment.env_1` |
| `environment.env_2` | PARTIAL · `environment.env_2` |
| `environment.env_3` | PARTIAL · `environment.env_3` |
| `volumes[].source` | PARTIAL · `volumes[].source` |
| `volumes[].target` | PARTIAL · `volumes[].target` |
| `logging.driver` | PARTIAL · `logging.driver` |
| `logging.max_size` | PARTIAL · `logging.max_size` |
| `logging.max_file` | PARTIAL · `logging.max_file` |
| `logging.compress` | PARTIAL · `logging.compress` |
| `logging.local_path` | PARTIAL · `logging.local_path` |

<details><summary>Reference documentation section index</summary>

| Reference section | Target coverage |
| --- | --- |
| [`README.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/README.md) · How it works | PARTIAL · [`README.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/README.md) is the target topic entry point |
| [`README.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/README.md) · Prerequisites | PARTIAL · [`README.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/README.md) is the target topic entry point |
| [`README.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/README.md) · Quick Start | PARTIAL · [`README.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/README.md) is the target topic entry point |
| [`README.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/README.md) · Released image | PARTIAL · [`README.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/README.md) is the target topic entry point |
| [`README.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/README.md) · Environment variables | PARTIAL · [`README.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/README.md) is the target topic entry point |
| [`README.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/README.md) · Multi-instance | PARTIAL · [`README.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/README.md) is the target topic entry point |
| [`README.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/README.md) · Compatibility | PARTIAL · [`README.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/README.md) is the target topic entry point |
| [`README.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/README.md) · Known limitations (Isaac Sim 5.1.0) | N/A · NVIDIA terms, Kit APIs or the NVIDIA engine matrix |
| [`README.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/README.md) · Examples | PARTIAL · [`README.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/README.md) is the target topic entry point |
| [`README.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/README.md) · Troubleshooting | PARTIAL · [`README.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/README.md) is the target topic entry point |
| [`README.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/README.md) · Smoke Tests | PARTIAL · [`README.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/README.md) is the target topic entry point |
| [`README.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/README.md) · License | PARTIAL · [`README.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/README.md) is the target topic entry point |
| [`doc/adr/0001-dockerfile-stage-topology.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/adr/0001-dockerfile-stage-topology.md) · Context | PARTIAL · see the capability mapping and target README. Dedicated reference section has no same-path document. |
| [`doc/adr/0001-dockerfile-stage-topology.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/adr/0001-dockerfile-stage-topology.md) · Decision | PARTIAL · see the capability mapping and target README. Dedicated reference section has no same-path document. |
| [`doc/adr/0001-dockerfile-stage-topology.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/adr/0001-dockerfile-stage-topology.md) · Consequences | PARTIAL · see the capability mapping and target README. Dedicated reference section has no same-path document. |
| [`doc/adr/0001-dockerfile-stage-topology.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/adr/0001-dockerfile-stage-topology.md) · Alternatives considered | PARTIAL · see the capability mapping and target README. Dedicated reference section has no same-path document. |
| [`doc/adr/0001-dockerfile-stage-topology.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/adr/0001-dockerfile-stage-topology.md) · Status | PARTIAL · see the capability mapping and target README. Dedicated reference section has no same-path document. |
| [`doc/adr/0001-dockerfile-stage-topology.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/adr/0001-dockerfile-stage-topology.md) · Update (owv#155, owv#156, under #37) | PARTIAL · see the capability mapping and target README. Dedicated reference section has no same-path document. |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · 測試層級對照（org 五層，ISTQB CTFL v4.0.1 §2.2.1） | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · 五層的名稱與判準 | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · 每個 suite 的層級 | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · 每一層在哪些階段執行（`main.yaml` 現況） | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · 指令對應 | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · 與規範不一致的地方 | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/omniverse_web_viewer_env.bats (36) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/legacy_ui_mode_ignored.bats (1) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/no_usd_viewer_dist.bats (4) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/no_upstream_submodule.bats (2) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/example_demo.bats (8) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/readme_operator_claims.bats (5) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/derive_image_tag.bats (15) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/tier_b_visual_e2e.bats (65) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/tier_b_boot_phases.bats (14) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/tier_b_gpu_diag.bats (9) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/tier_b_vram.bats (9) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/tier_b_producer.bats (13) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/tier_b_warmup.bats (6) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/tier_b_producer_loss.bats (11) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/require_attestation.bats (17) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/runtime_default_cmd.bats (10) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/verify_tier_b_attestation.bats (34) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/ci_scope.bats (17) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/ci_stage_coverage.bats (8) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/ci_commit_attribution.bats (6) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/python_coverage_gate.bats (4) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/coverage_gate_wiring.bats (18) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/release_gate_workflow.bats (218) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/serve_parentage.bats (2) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/bats/smoke/devel-test/runtime_boot_smoke.bats (24) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · packages/stream-core/test/ (45, node --test) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · apps/stream-only/test/ (84, node --test) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · examples/embedded-site-demo/test/ (7, node --test) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/e2e/tier-b-warmup.test.mjs (14, node --test) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/e2e/tier-b-producer-loss.test.mjs (12, node --test) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · test/e2e/ (11, Playwright + headless Chromium) | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · `config-dial.spec.ts` (1) -- project `chromium` | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · `status-loopback.spec.ts` (8) -- project `chromium-loopback` | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · `tier-b-visual.spec.ts` (1) -- project `chromium-tier-b` | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |
| [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/364b39af9ab3d3aef08a42364c202cf1cfeb9547/doc/test/TEST.md) · Where they run | PARTIAL · [`doc/test/TEST.md`](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/5542927214cbb1dc865a4fa76a0af8de99fc905c/doc/test/TEST.md) is the target topic entry point |

</details>

## PR process audit

Available PRs numbered 6 and above at the start of verification. The title and issue link identify the declared event. One commit is the clearest minimum. Review each multi-commit or multi-topic row before accepting scope. The comment scan covers added standalone comment lines in source diffs. Inline comments and docstrings need review. Attachment links are evidence cues. Video and chart format were checked separately where reported below.

| PR / declared event | Issue evidence | Commits | Code comments | Evidence on PR |
| --- | --- | --- | --- | --- |
| [#6](https://github.com/ycpss91255-lab/mujoco_web_viewer/pull/6) docs: archive independent viewer verification | No issue link found | 1 | no code paths in changed-file list | video or attachment link / body/comment table |
