# R14 independent verification of mujoco_web_viewer

Target [2d1aee5ff92e568d2130c049bd4893ad5daabd8c](https://github.com/ycpss91255-lab/mujoco_web_viewer/tree/2d1aee5ff92e568d2130c049bd4893ad5daabd8c). Reference [omniverse_web_viewer](https://github.com/ycpss91255-lab/omniverse_web_viewer/tree/35454d87d6a62627a25325dca60c0e88673565b8). Runtime host `core.cyc-nuc-004`.

## Cross-repository verdict

**Release verdict.** Both simulator checkouts built their stream stage. The default path downloaded the published rc2 images with the viewer override unset. Both release workflows require a live-producer browser gate. The release PR attachments encode at 60 fps. Source-level browser samples point to idle and small-motion intervals in warehouse recordings, with lower Gazebo message delivery during actuation. The separate viewer demo recipes still export at 24 fps.

The synchronized physics record distinguishes engine-specific law checks from effect agreement. Collision decomposition and fork insertion remain the highest-priority physics parity gap. Browser cadence, WebSocket cadence, canvas changes and encoded timestamps measure different parts of the path. A nominal 60 fps file can repeat frames.

## Ranked remaining work

1. Archive original browser and simulator timestamps with the result clips and make 60 fps a separate acceptance criterion from live picture.
2. Assert warehouse load motion and camera-bot sensors through the published-image browser path.
3. Tighten release evidence and issue links where the PR audit shows gaps.

## R11 findings on current main

FIXED means the named implementation or coverage gap has a current counterpart. Runtime sections specify what was demonstrated independently. STILL OPEN includes narrower implementations and evidence gaps. REGRESSED applies where a previously demonstrated outcome now fails.

| Finding from R11 | Disposition | R14 evidence and remaining work |
| --- | --- | --- |
| Published default viewer | FIXED | Fresh rc2 pull in the simulator README flow. The final v0.1.0 milestone is pending. |
| Real producer picture gate and mock-only concern | FIXED | Chromium is required by each release roll-up. Gazebo asserts live canvas motion. MuJoCo requires an uploaded real-stream PNG. |
| Release CI requires the exact published image | FIXED | The simulator visual CI scripts require the pinned image and inspect its registry manifest. |
| 60 fps video, including release-gate clips | STILL OPEN | Both current release PR attachments encode at 60 fps. The repository demo recipes still export fps=24 and demonstrate intentional producer stalls. Preserve original capture timestamps with every result attachment. |
| Warehouse example has no drive path | FIXED | Both simulator sources have a documented ROS drive lane and a warehouse motion test. The simulator and viewer reports include R14 canvas evidence. |
| Isaac B-218 pitch, D1 contact window, timed planar data | STILL OPEN | All three missing comparisons are explicit in the common record. Extend the Isaac probes to record the ported observables. |
| Collision approximation, pallet insertion and entry map | STILL OPEN | The three Isaac acceptance scripts have no same-purpose target workload in the audited source. Add a pocket obstruction, real insertion, and entry-clearance map. |
| C-221 articulation sweep | FIXED | Both targets now have a checked-in articulated-seam trial. The common record marks Gazebo informational, MuJoCo PASS and Isaac backend ERROR. |
| Planar /cmd_vel lane | FIXED | Both targets implement the ROS lane. Apply the scope qualification in the physics section for the floating-body/contact comparison. |
| Process evidence and closing issues | STILL OPEN | See the PR audit. Older PRs still contain gaps. Review attachment contents and commit boundaries before treating candidate signals as compliance. |
| Release tag validation | FIXED | [script/ci/release_version.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/ci/release_version.sh) validates the release tag shape. |
| Changed-scope selection, release-blocked report and attestation | STILL OPEN | The gate is wired through CI. Publish explicit phase and evidence information in the release path. |
| Status transition scenario | FIXED | [PR #40](https://github.com/ycpss91255-lab/mujoco_web_viewer/pull/40) covers [producer loss](evidence/issue-39/loss.mp4) ([source hashes](evidence/issue-39/source.framemd5)) and [silence after hello](evidence/issue-39/silence.mp4) ([source hashes](evidence/issue-39/silence.framemd5)) in Chromium. Producer loss must show Stalled within 6 s and Reconnecting within 16 s. The reload test allows 2 s extra for model startup after Connected. Both require reauthentication and a hidden overlay once frames resume. |
| Arm64 runtime check | STILL OPEN | Gazebo includes arm64-runtime in the roll-up. MuJoCo roll-up has no matching leg. |
| Reference controls and embedding parity | STILL OPEN | Compare connect/status/control/embedding features against the Isaac viewer source inventory. Add missing operator-visible paths where protocol semantics apply. |

[R11 Claude verdict](r11-claude.md) · [R11 Codex verdict](r11-codex.md)

## Published rc2 and browser timing

The rc2 image was absent before the build and the run hook downloaded `sha256:46232ddd2914f98119831e0b2734b88be0c0b32990847cb70a216c4e07eb7f73` with the viewer image override unset. The checkout used isolation and an ownership label. The probe counted requestAnimationFrame timestamps and WebSocket messages independently of the encoder. The preserved runs use a retained WebGL buffer and read a 160×120 raster after rendering. The unpreserved MuJoCo readback returned a cleared buffer and is excluded from the canvas analysis. Readback adds overhead and can miss small pixel motion. Preserved samples use 7.5 seconds. Other samples use six seconds.

| Scene | rAF/s | WebSocket messages/s | rAF gaps >25 ms | Changed canvas hashes | Endpoint PNGs |
| --- | ---: | ---: | ---: | --- | --- |
| pendulum | 59.84 | 48.67 | 1 | Invalid readback | Changed |
| camera_bot | 59.84 | 58.00 | 1 | Invalid readback | Identical |
| warehouse_pushback | 59.84 | 58.34 | 1 | Invalid readback | Identical |
| driven | 59.50 | 58.50 | 2 | Invalid readback | Changed |
| pendulum-preserved | 60.00 | 58.00 | 0 | 434/450 transitions | Changed |
| driven-preserved | 60.00 | 58.27 | 0 | 276/450 transitions | Changed |

Release PR #12 retained 16.2 frames/s under mpdecimate while every one-second bin had 60 exact decoded hash transitions, including the first frame. The independent rc2 pendulum sample shows frequent changes before encoding. This is evidence of a near-duplicate threshold effect, with no evidence for a 16 Hz browser ceiling. The original producer timestamps are unavailable.

Reproduction scope includes the published rc2 sidecar, both documented YAML scenes and a separate warehouse run with ROS 2 commands. Camera bot was opened without a velocity command. The checkout-scoped stop removed the stack and sidecar.

![mujoco-camera_bot-end](evidence/r14-codex/mujoco-camera_bot-end.png)

![mujoco-camera_bot-start](evidence/r14-codex/mujoco-camera_bot-start.png)

![mujoco-driven-end](evidence/r14-codex/mujoco-driven-end.png)

![mujoco-driven-preserved-end](evidence/r14-codex/mujoco-driven-preserved-end.png)

![mujoco-driven-preserved-start](evidence/r14-codex/mujoco-driven-preserved-start.png)

![mujoco-driven-start](evidence/r14-codex/mujoco-driven-start.png)

![mujoco-pendulum-end](evidence/r14-codex/mujoco-pendulum-end.png)

![mujoco-pendulum-preserved-end](evidence/r14-codex/mujoco-pendulum-preserved-end.png)

![mujoco-pendulum-preserved-start](evidence/r14-codex/mujoco-pendulum-preserved-start.png)

![mujoco-pendulum-start](evidence/r14-codex/mujoco-pendulum-start.png)

![mujoco-warehouse_pushback-end](evidence/r14-codex/mujoco-warehouse_pushback-end.png)

![mujoco-warehouse_pushback-start](evidence/r14-codex/mujoco-warehouse_pushback-start.png)

## Published clip sampling

Average encoded FPS and duration come from ffprobe. Retained frames use FFmpeg mpdecimate over the entire clip. Compression, HUD changes, and intentional stalls affect the retained count. Playback clock alignment requires a visible clock or timestamp sidecar.

| Source PR | Encoded FPS | Seconds | Retained frames |
| --- | ---: | ---: | ---: |
| [#12 attachment 1](https://github.com/ycpss91255-lab/mujoco_web_viewer/pull/12) | 60/1 | 6.000 | 97 (16.2/s) |

![Published clip frame](evidence/r14-codex/mujoco_web_viewer-12-1.png)

## Capability scope

The reference uses a WebRTC video element and a stream connection lifecycle. The target consumes a simulator state protocol and renders WebGL locally. Browser access, motion and disconnect feedback have counterparts. Isaac WebRTC signaling, warmup and RTX producer controls are N/A as direct protocol checks. Equivalent state-stream behavior remains relevant.

## Docker and organization base

| Repository | Dockerfile base | Stages in order |
| --- | --- | --- |
| omniverse_web_viewer | "ubuntu:24.04" | sys, devel-base, stream-only-build, runtime, devel, runtime-test, example, ctx-listing, test-tools-stage, kcov-builder, devel-test, e2e-test |
| mujoco_web_viewer | node:24-bookworm-slim | test-tools-stage, sys, devel-base, scene-build, example-build, server-deps, runtime, devel, kcov-builder, devel-test, runtime-test, e2e-test, example, example-test |

Simulator images use ROS Jazzy and the engine vendor stack. Isaac uses NVIDIA Isaac Sim and a separate UID probe stage. Viewer stages layer service and browser build steps above their configured Node base. The vendored organization base supplies checkout configuration, the Docker wrapper and CI tooling where present.

## GitHub process audit

The table records closing references, commit and changed-file counts, detected added comment-like lines outside the vendored base, and evidence signals from the PR body. A count alone cannot establish minimal commits, one-event scope, inline playback or chart correctness. An attachment can be an image. Generated files and syntax can produce comment candidates.

| PR | State | Closing issues | Commits | Files | Comment candidates | Evidence signals |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| [#6](https://github.com/ycpss91255-lab/mujoco_web_viewer/pull/6) | merged | 0 | 1 | 64 | — | attachment, table |
| [#8](https://github.com/ycpss91255-lab/mujoco_web_viewer/pull/8) | merged | 1 | 1 | 4 | 0 | — |
| [#10](https://github.com/ycpss91255-lab/mujoco_web_viewer/pull/10) | merged | 1 | 2 | 26 | 0 | table |
| [#12](https://github.com/ycpss91255-lab/mujoco_web_viewer/pull/12) | merged | 1 | 2 | 3 | 0 | attachment, table, TDD |

## Command and configuration index

| Surface | Name | Isaac reference | Target |
| --- | --- | --- | --- |
| recipe | `default` | yes | yes |
| setup table | `build` | yes | yes |
| setup table | `build.args` | yes | yes |
| setup table | `deploy` | yes | yes |
| setup table | `environment` | yes | yes |
| setup table | `gui` | yes | yes |
| setup table | `image.rules` | yes | yes |
| setup table | `lifecycle` | — | yes |
| setup table | `logging` | yes | yes |
| setup table | `network` | yes | yes |
| setup table | `resources` | yes | yes |
| setup table | `security` | yes | yes |
| setup table | `volumes` | yes | yes |
| documented environment variable | `EXAMPLE_PORT` | — | yes |
| documented environment variable | `HOME` | — | yes |
| documented environment variable | `MEDIA_PORT` | yes | — |
| documented environment variable | `MJ_WS_AUTH_KEY` | — | yes |
| documented environment variable | `MJ_WS_HOST` | — | yes |
| documented environment variable | `MJ_WS_PORT` | — | yes |
| documented environment variable | `NO_UPDATE_CHECK` | — | yes |
| documented environment variable | `PLAYWRIGHT_BROWSERS_PATH` | — | yes |
| documented environment variable | `SERVE_PORT` | yes | yes |
| documented environment variable | `SIGNALING_PORT` | yes | — |
| documented environment variable | `SIGNALING_SERVER` | yes | — |
| documented environment variable | `VIEWER_APP_DIR` | — | yes |
| documented environment variable | `VIEWER_EXAMPLE` | — | yes |
| documented environment variable | `VIEWER_HOST_CONFIG` | — | yes |

## Reference documentation sections

| Reference section | Target observation |
| --- | --- |
| README.md · omniverse_web_viewer | No same-title section |
| README.md · How it works | PARTIAL · same heading exists |
| README.md · Prerequisites | PARTIAL · same heading exists |
| README.md · Quick Start | No same-title section |
| README.md · 1. Build (one-time) | No same-title section |
| README.md · 2. Run the lean runtime (default: 127.0.0.1:49100, serve on 5173) | No same-title section |
| README.md · 3. Open Chrome -> http://<host-ip>:5173 | No same-title section |
| README.md · stream-only (default): auto-connects into the full-screen stream, no click | No same-title section |
| README.md · Released image | PARTIAL · same heading exists |
| README.md · Environment variables | No same-title section |
| README.md · Multi-instance | PARTIAL · same heading exists |
| README.md · Compatibility | PARTIAL · same heading exists |
| README.md · Known limitations (Isaac Sim 5.1.0) | No same-title section |
| README.md · Examples | PARTIAL · same heading exists |
| README.md · Troubleshooting | PARTIAL · same heading exists |
| README.md · Smoke Tests | PARTIAL · same heading exists |
| README.md · License | No same-title section |
| doc/test/TEST.md · TEST.md | No same-title section |
| doc/test/TEST.md · 測試層級對照（org 五層，ISTQB CTFL v4.0.1 §2.2.1） | No same-title section |
| doc/test/TEST.md · 五層的名稱與判準 | No same-title section |
| doc/test/TEST.md · 每個 suite 的層級 | No same-title section |
| doc/test/TEST.md · 每一層在哪些階段執行（`main.yaml` 現況） | No same-title section |
| doc/test/TEST.md · 指令對應 | No same-title section |
| doc/test/TEST.md · 與規範不一致的地方 | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/omniverse_web_viewer_env.bats (36) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/legacy_ui_mode_ignored.bats (1) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/no_usd_viewer_dist.bats (4) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/no_upstream_submodule.bats (2) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/example_demo.bats (8) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/readme_operator_claims.bats (5) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/derive_image_tag.bats (15) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/tier_b_visual_e2e.bats (65) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/tier_b_boot_phases.bats (14) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/tier_b_gpu_diag.bats (9) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/tier_b_vram.bats (9) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/tier_b_producer.bats (13) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/tier_b_warmup.bats (6) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/tier_b_producer_loss.bats (11) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/require_attestation.bats (17) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/runtime_default_cmd.bats (10) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/verify_tier_b_attestation.bats (34) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/ci_scope.bats (17) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/ci_stage_coverage.bats (8) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/ci_commit_attribution.bats (6) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/python_coverage_gate.bats (4) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/coverage_gate_wiring.bats (18) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/release_gate_workflow.bats (221) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/serve_parentage.bats (2) | No same-title section |
| doc/test/TEST.md · test/bats/smoke/devel-test/runtime_boot_smoke.bats (24) | No same-title section |
| doc/test/TEST.md · packages/stream-core/test/ (45, node --test) | No same-title section |
| doc/test/TEST.md · apps/stream-only/test/ (84, node --test) | No same-title section |
| doc/test/TEST.md · examples/embedded-site-demo/test/ (7, node --test) | No same-title section |
| doc/test/TEST.md · test/e2e/tier-b-warmup.test.mjs (14, node --test) | No same-title section |
| doc/test/TEST.md · test/e2e/tier-b-producer-loss.test.mjs (12, node --test) | No same-title section |
| doc/test/TEST.md · test/e2e/ (11, Playwright + headless Chromium) | No same-title section |
| doc/test/TEST.md · `config-dial.spec.ts` (1) -- project `chromium` | No same-title section |
| doc/test/TEST.md · `status-loopback.spec.ts` (8) -- project `chromium-loopback` | No same-title section |
| doc/test/TEST.md · `tier-b-visual.spec.ts` (1) -- project `chromium-tier-b` | No same-title section |
| doc/test/TEST.md · Where they run | No same-title section |

## Reference source inventory

The inventory comes from the reference Git tree. Same-path or same-name candidates are marked PARTIAL unless demonstrated in the runtime section. An unmatched name is a source-search result and may have a semantic counterpart under another name. Binary visual assets are represented by their consuming source or documentation.

| Reference asset | Target source observation |
| --- | --- |
| [.github/workflows/base-version-monitor.yaml](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/.github/workflows/base-version-monitor.yaml) | PARTIAL · [.github/workflows/base-version-monitor.yaml](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/.github/workflows/base-version-monitor.yaml) |
| [.github/workflows/main.yaml](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/.github/workflows/main.yaml) | PARTIAL · [.github/workflows/main.yaml](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/.github/workflows/main.yaml) |
| [Dockerfile](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/Dockerfile) | PARTIAL · [Dockerfile](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/Dockerfile) |
| [LICENSE](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/LICENSE) | PARTIAL · [LICENSE](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/LICENSE) |
| [README.md](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/README.md) | PARTIAL · [README.md](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/README.md) |
| [apps/stream-only/index.html](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/apps/stream-only/index.html) | PARTIAL · [apps/scene-only/index.html](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/apps/scene-only/index.html) |
| [apps/stream-only/package.json](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/apps/stream-only/package.json) | PARTIAL · [apps/scene-only/package.json](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/apps/scene-only/package.json) |
| [config/.gitkeep](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/config/.gitkeep) | PARTIAL · [config/.gitkeep](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/config/.gitkeep) |
| [config/host.yaml.example](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/config/host.yaml.example) | PARTIAL · [config/host.yaml.example](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/config/host.yaml.example) |
| [doc/README.ja.md](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/doc/README.ja.md) | PARTIAL · [doc/README.ja.md](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/doc/README.ja.md) |
| [doc/README.zh-CN.md](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/doc/README.zh-CN.md) | PARTIAL · [doc/README.zh-CN.md](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/doc/README.zh-CN.md) |
| [doc/README.zh-TW.md](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/doc/README.zh-TW.md) | PARTIAL · [doc/README.zh-TW.md](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/doc/README.zh-TW.md) |
| [doc/changelog/CHANGELOG.md](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/doc/changelog/CHANGELOG.md) | PARTIAL · [doc/changelog/CHANGELOG.md](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/doc/changelog/CHANGELOG.md) |
| [doc/test/TEST.md](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/doc/test/TEST.md) | PARTIAL · [doc/test/TEST.md](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/doc/test/TEST.md) |
| [justfile](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/justfile) | PARTIAL · [justfile](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/justfile) |
| [packages/stream-core/package.json](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/packages/stream-core/package.json) | PARTIAL · [packages/mj-core/package.json](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/packages/mj-core/package.json) |
| [script/base/completions.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/base/completions.sh) | PARTIAL · [script/base/completions.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/base/completions.sh) |
| [script/base/justfile.base](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/base/justfile.base) | PARTIAL · [script/base/justfile.base](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/base/justfile.base) |
| [script/build.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/build.sh) | PARTIAL · [script/build.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/build.sh) |
| [script/ci/runtime_boot_smoke.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/runtime_boot_smoke.sh) | PARTIAL · [script/ci/runtime_boot_smoke.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/ci/runtime_boot_smoke.sh) |
| [script/ci/serve_parentage.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/serve_parentage.sh) | PARTIAL · [script/ci/serve_parentage.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/ci/serve_parentage.sh) |
| [script/docker/justfile.docker](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/docker/justfile.docker) | PARTIAL · [script/docker/justfile.docker](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/docker/justfile.docker) |
| [script/entrypoint.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/entrypoint.sh) | PARTIAL · [script/entrypoint.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/entrypoint.sh) |
| [script/exec.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/exec.sh) | PARTIAL · [script/exec.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/exec.sh) |
| [script/hooks/post/build.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/hooks/post/build.sh) | PARTIAL · [script/hooks/post/build.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/hooks/post/build.sh) |
| [script/hooks/post/exec.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/hooks/post/exec.sh) | PARTIAL · [script/hooks/post/exec.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/hooks/post/exec.sh) |
| [script/hooks/post/prune.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/hooks/post/prune.sh) | PARTIAL · [script/hooks/post/prune.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/hooks/post/prune.sh) |
| [script/hooks/post/run.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/hooks/post/run.sh) | PARTIAL · [script/hooks/post/run.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/hooks/post/run.sh) |
| [script/hooks/post/setup.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/hooks/post/setup.sh) | PARTIAL · [script/hooks/post/setup.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/hooks/post/setup.sh) |
| [script/hooks/post/setup_tui.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/hooks/post/setup_tui.sh) | PARTIAL · [script/hooks/post/setup_tui.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/hooks/post/setup_tui.sh) |
| [script/hooks/post/stop.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/hooks/post/stop.sh) | PARTIAL · [script/hooks/post/stop.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/hooks/post/stop.sh) |
| [script/hooks/pre/build.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/hooks/pre/build.sh) | PARTIAL · [script/hooks/pre/build.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/hooks/pre/build.sh) |
| [script/hooks/pre/exec.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/hooks/pre/exec.sh) | PARTIAL · [script/hooks/pre/exec.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/hooks/pre/exec.sh) |
| [script/hooks/pre/prune.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/hooks/pre/prune.sh) | PARTIAL · [script/hooks/pre/prune.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/hooks/pre/prune.sh) |
| [script/hooks/pre/run.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/hooks/pre/run.sh) | PARTIAL · [script/hooks/pre/run.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/hooks/pre/run.sh) |
| [script/hooks/pre/setup.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/hooks/pre/setup.sh) | PARTIAL · [script/hooks/pre/setup.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/hooks/pre/setup.sh) |
| [script/hooks/pre/setup_tui.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/hooks/pre/setup_tui.sh) | PARTIAL · [script/hooks/pre/setup_tui.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/hooks/pre/setup_tui.sh) |
| [script/hooks/pre/stop.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/hooks/pre/stop.sh) | PARTIAL · [script/hooks/pre/stop.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/hooks/pre/stop.sh) |
| [script/justfile](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/justfile) | PARTIAL · [script/justfile](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/justfile) |
| [script/local/justfile.local](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/local/justfile.local) | PARTIAL · [script/local/justfile.local](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/local/justfile.local) |
| [script/local/local.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/local/local.sh) | PARTIAL · [script/local/local.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/local/local.sh) |
| [script/prune.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/prune.sh) | PARTIAL · [script/prune.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/prune.sh) |
| [script/run.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/run.sh) | PARTIAL · [script/run.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/run.sh) |
| [script/setup.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/setup.sh) | PARTIAL · [script/setup.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/setup.sh) |
| [script/setup_tui.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/setup_tui.sh) | PARTIAL · [script/setup_tui.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/setup_tui.sh) |
| [script/stop.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/stop.sh) | PARTIAL · [script/stop.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/stop.sh) |
| [script/template/justfile.template](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/template/justfile.template) | PARTIAL · [script/template/justfile.template](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/template/justfile.template) |
| [script/template/new.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/template/new.sh) | PARTIAL · [script/template/new.sh](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/template/new.sh) |
| [script/template/skel](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/template/skel) | PARTIAL · [script/template/skel](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/script/template/skel) |
| [setup.toml](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/setup.toml) | PARTIAL · [setup.toml](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/setup.toml) |
| [test/bats/smoke/devel-test/example_demo.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/example_demo.bats) | PARTIAL · [test/bats/example_demo.bats](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/test/bats/example_demo.bats) |
| [test/bats/smoke/devel-test/readme_operator_claims.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/readme_operator_claims.bats) | PARTIAL · [test/bats/readme_operator_claims.bats](https://github.com/ycpss91255-lab/mujoco_web_viewer/blob/2d1aee5ff92e568d2130c049bd4893ad5daabd8c/test/bats/readme_operator_claims.bats) |
| [apps/stream-only/.eslintrc.cjs](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/apps/stream-only/.eslintrc.cjs) | No direct filename counterpart |
| [apps/stream-only/src/main.ts](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/apps/stream-only/src/main.ts) | No direct filename counterpart |
| [apps/stream-only/src/resolveTarget.js](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/apps/stream-only/src/resolveTarget.js) | No direct filename counterpart |
| [apps/stream-only/src/streamStatus.js](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/apps/stream-only/src/streamStatus.js) | No direct filename counterpart |
| [apps/stream-only/src/streamTarget.json](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/apps/stream-only/src/streamTarget.json) | No direct filename counterpart |
| [apps/stream-only/test/manifest.test.js](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/apps/stream-only/test/manifest.test.js) | No direct filename counterpart |
| [apps/stream-only/test/resolveTarget.test.js](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/apps/stream-only/test/resolveTarget.test.js) | No direct filename counterpart |
| [apps/stream-only/test/streamStatus.test.js](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/apps/stream-only/test/streamStatus.test.js) | No direct filename counterpart |
| [apps/stream-only/tsconfig.json](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/apps/stream-only/tsconfig.json) | No direct filename counterpart |
| [apps/stream-only/vite.config.ts](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/apps/stream-only/vite.config.ts) | No direct filename counterpart |
| [doc/adr/0001-dockerfile-stage-topology.md](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/doc/adr/0001-dockerfile-stage-topology.md) | No direct filename counterpart |
| [packages/stream-core/src/buildStreamConfig.js](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/packages/stream-core/src/buildStreamConfig.js) | No direct filename counterpart |
| [packages/stream-core/src/connectStream.js](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/packages/stream-core/src/connectStream.js) | No direct filename counterpart |
| [packages/stream-core/src/describeStreamError.js](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/packages/stream-core/src/describeStreamError.js) | No direct filename counterpart |
| [packages/stream-core/src/index.js](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/packages/stream-core/src/index.js) | No direct filename counterpart |
| [packages/stream-core/test/buildStreamConfig.test.js](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/packages/stream-core/test/buildStreamConfig.test.js) | No direct filename counterpart |
| [packages/stream-core/test/connectStream.test.js](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/packages/stream-core/test/connectStream.test.js) | No direct filename counterpart |
| [packages/stream-core/test/describeStreamError.test.js](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/packages/stream-core/test/describeStreamError.test.js) | No direct filename counterpart |
| [packages/stream-core/test/index.test.js](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/packages/stream-core/test/index.test.js) | No direct filename counterpart |
| [packages/stream-core/test/manifest.test.js](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/packages/stream-core/test/manifest.test.js) | No direct filename counterpart |
| [packages/stream-core/test/sources.test.js](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/packages/stream-core/test/sources.test.js) | No direct filename counterpart |
| [script/ci/changed_scope.py](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/changed_scope.py) | No direct filename counterpart |
| [script/ci/check_release_gates.py](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/check_release_gates.py) | No direct filename counterpart |
| [script/ci/check_release_gates.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/check_release_gates.sh) | No direct filename counterpart |
| [script/ci/derive_image_tag.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/derive_image_tag.sh) | No direct filename counterpart |
| [script/ci/gate_result.py](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/gate_result.py) | No direct filename counterpart |
| [script/ci/producer-loss-limits.json](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/producer-loss-limits.json) | No direct filename counterpart |
| [script/ci/require_attestation.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/require_attestation.sh) | No direct filename counterpart |
| [script/ci/runtime_default_cmd_smoke.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/runtime_default_cmd_smoke.sh) | No direct filename counterpart |
| [script/ci/tier_b_boot_phases.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/tier_b_boot_phases.sh) | No direct filename counterpart |
| [script/ci/tier_b_gpu_diag.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/tier_b_gpu_diag.sh) | No direct filename counterpart |
| [script/ci/tier_b_visual_e2e.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/tier_b_visual_e2e.sh) | No direct filename counterpart |
| [script/ci/tier_b_vram.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/tier_b_vram.sh) | No direct filename counterpart |
| [script/ci/verify_tier_b_attestation.py](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/verify_tier_b_attestation.py) | No direct filename counterpart |
| [script/ci/visual_thresholds.json](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/script/ci/visual_thresholds.json) | No direct filename counterpart |
| [test/bats/smoke/devel-test/ci_commit_attribution.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/ci_commit_attribution.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/ci_scope.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/ci_scope.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/ci_stage_coverage.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/ci_stage_coverage.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/coverage_gate_wiring.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/coverage_gate_wiring.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/derive_image_tag.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/derive_image_tag.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/legacy_ui_mode_ignored.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/legacy_ui_mode_ignored.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/no_upstream_submodule.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/no_upstream_submodule.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/no_usd_viewer_dist.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/no_usd_viewer_dist.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/omniverse_web_viewer_env.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/omniverse_web_viewer_env.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/python_coverage_gate.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/python_coverage_gate.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/release_gate_workflow.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/release_gate_workflow.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/require_attestation.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/require_attestation.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/runtime_boot_smoke.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/runtime_boot_smoke.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/runtime_default_cmd.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/runtime_default_cmd.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/serve_parentage.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/serve_parentage.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/tier_b_boot_phases.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/tier_b_boot_phases.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/tier_b_gpu_diag.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/tier_b_gpu_diag.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/tier_b_producer.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/tier_b_producer.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/tier_b_producer_loss.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/tier_b_producer_loss.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/tier_b_visual_e2e.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/tier_b_visual_e2e.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/tier_b_vram.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/tier_b_vram.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/tier_b_warmup.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/tier_b_warmup.bats) | No direct filename counterpart |
| [test/bats/smoke/devel-test/verify_tier_b_attestation.bats](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/bats/smoke/devel-test/verify_tier_b_attestation.bats) | No direct filename counterpart |
| [test/coverage-gate/owv_coverage.pth](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/coverage-gate/owv_coverage.pth) | No direct filename counterpart |
| [test/coverage-gate/python.coveragerc](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/coverage-gate/python.coveragerc) | No direct filename counterpart |
| [test/e2e/.eslintrc.cjs](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/.eslintrc.cjs) | No direct filename counterpart |
| [test/e2e/.gitignore](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/.gitignore) | No direct filename counterpart |
| [test/e2e/config-dial.spec.ts](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/config-dial.spec.ts) | No direct filename counterpart |
| [test/e2e/package-lock.json](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/package-lock.json) | No direct filename counterpart |
| [test/e2e/package.json](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/package.json) | No direct filename counterpart |
| [test/e2e/playwright.config.ts](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/playwright.config.ts) | No direct filename counterpart |
| [test/e2e/producer/tier_b_producer.py](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/producer/tier_b_producer.py) | No direct filename counterpart |
| [test/e2e/run-in-image.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/run-in-image.sh) | No direct filename counterpart |
| [test/e2e/run-tier-b.sh](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/run-tier-b.sh) | No direct filename counterpart |
| [test/e2e/status-loopback.spec.ts](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/status-loopback.spec.ts) | No direct filename counterpart |
| [test/e2e/tier-b-producer-loss.mjs](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/tier-b-producer-loss.mjs) | No direct filename counterpart |
| [test/e2e/tier-b-producer-loss.test.mjs](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/tier-b-producer-loss.test.mjs) | No direct filename counterpart |
| [test/e2e/tier-b-visual.spec.ts](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/tier-b-visual.spec.ts) | No direct filename counterpart |
| [test/e2e/tier-b-warmup.mjs](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/tier-b-warmup.mjs) | No direct filename counterpart |
| [test/e2e/tier-b-warmup.test.mjs](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/tier-b-warmup.test.mjs) | No direct filename counterpart |
| [test/e2e/tsconfig.json](https://github.com/ycpss91255-lab/omniverse_web_viewer/blob/35454d87d6a62627a25325dca60c0e88673565b8/test/e2e/tsconfig.json) | No direct filename counterpart |
