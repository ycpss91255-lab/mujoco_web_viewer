# R14 independent verification of the rc2 candidate: mujoco_web_viewer

Independent Claude verification of the rc2 candidate against the Isaac repos themselves (isaac, omniverse_web_viewer, isaac_physics_test). This file holds the part of the verdict about this repo plus the cross-repo summary. Evidence: [`evidence/r14-claude/`](evidence/r14-claude/).

Run results without a linked artifact are verifier observations from the original check. Cross-repo source findings refer to the revisions listed below.

## mujoco_web_viewer (rc2 = 2d1aee5)

| Check | Result | Evidence |
|---|---|---|
| Published `0.1.0-rc2` pulled by the sim default flow | PASS, digest `sha256:46232ddd…`, label revision 2d1aee5 | Verifier observation |
| Live rate with hardware WebGL | Pendulum: 59.9 rAF/s, 58.0 WS messages/s, 57.5 distinct canvas frames/s | [Hardware WebGL summary](evidence/r14-claude/pend-gpu-analysis.json) |
| Live rate with SwiftShader | Pendulum with probe: 35.9 rAF/s (32.8–38.4 per 5 s window), 35.8 distinct canvas frames/s, 57.2 WS state changes/s | [SwiftShader summary](evidence/r14-claude/pend-sw-analysis.json) |
| Release-gate clip (#12, claimed 16.2 mpdecimate vs 59.8 hash changes) | 360 distinct decoded frames. Default mpdecimate kept 22, 18, 17, 15, 14 and 11 frames in successive seconds, consistent with the decaying swing | [Release-gate clip](evidence/r14-claude/release-gate-clip-from-pr12.mp4) |
| Real-producer release gate | FIXED (source read): `chromium-e2e` builds the `mujoco` stream stage and checks/uploads the canvas picture; `publish-image` needs `ci-rollup`, which needs `chromium-e2e`. The simulator is pinned to mujoco 065da2a (parity-r2), not current main, so the gate does not test the stream the rc2 sims ship | `.github/workflows/main.yaml` |
| arm64 runtime | PRESENT (`runtime-boot` matrix incl. `ubuntu-24.04-arm`, since f16d2ce). The R11 Claude "missing" claim was a false FAIL | workflow |
| Status transitions | PRESENT: `test/e2e/scene.mjs` asserts the stalled text | source read |
| Release tag shape | PRESENT (source read): `verify-tag-on-main` calls `verify_release.sh`, which validates `vMAJOR.MINOR.PATCH[-PRERELEASE]` and caps tags at 129 characters | [`release_version.sh`](../../script/ci/release_version.sh) |
| Changed-scope selection, release-blocked report | STILL OPEN | workflow |
| Final `v0.1.0` | not cut | `git tag` |

![pendulum strip](evidence/r14-claude/pend-gpu-strip.png)

The two full 20 s real-time pendulum videos were captured with x11grab. Both full clips and the hardware excerpt use lossy H.264 High (yuv420p, x264 CRF 23). The PR #12 release-gate clip uses lossy H.264 (x264 CRF 19). The [hardware WebGL probe log](evidence/r14-claude/pend-gpu-probe.json) records a WebGL context loss, an HTTP 404, and context restoration at startup before the measurement window.

The [hardware WebGL](evidence/r14-claude/pend-gpu-probe.json) and [SwiftShader](evidence/r14-claude/pend-sw-probe.json) probes record per-rAF canvas hashes. The summary field `encoded_exact_distinct_per_s` counts changes between consecutive decoded MP4 frame hashes per second. The table's unique decoded hashes count distinct hashes across each full MP4 file.

All four videos report 60/1 for both frame rates. The distinct decoded-frame totals match the zero-threshold filter counts. The release-gate row above and the analysis JSON also report the default-threshold filter results.

| Recording | Decoded frames | Unique decoded hashes | Frame-rate and distinct-frame evidence |
|---|---:|---:|---|
| [Hardware WebGL, full capture](evidence/r14-claude/pend-gpu.mp4) | 1,200 | 1,191 | [ffprobe](evidence/r14-claude/pend-gpu-ffprobe.txt), [framemd5](evidence/r14-claude/pend-gpu-framemd5.txt), [zero-threshold mpdecimate](evidence/r14-claude/pend-gpu-mpdecimate-zero.txt) |
| [SwiftShader, full capture](evidence/r14-claude/pend-sw.mp4) | 1,200 | 1,195 | [ffprobe](evidence/r14-claude/pend-sw-ffprobe.txt), [framemd5](evidence/r14-claude/pend-sw-framemd5.txt), [zero-threshold mpdecimate](evidence/r14-claude/pend-sw-mpdecimate-zero.txt) |
| [Hardware WebGL, excerpt](evidence/r14-claude/pend-gpu-8s.mp4) | 482 | 482 | [ffprobe](evidence/r14-claude/pend-gpu-8s-ffprobe.txt), [framemd5](evidence/r14-claude/pend-gpu-8s-framemd5.txt), [zero-threshold mpdecimate](evidence/r14-claude/pend-gpu-8s-mpdecimate-zero.txt) |
| [PR #12 release gate](evidence/r14-claude/release-gate-clip-from-pr12.mp4) | 360 | 360 | [ffprobe](evidence/r14-claude/release-gate-clip-from-pr12-ffprobe.txt), [framemd5](evidence/r14-claude/release-gate-clip-from-pr12-framemd5.txt), [zero-threshold mpdecimate](evidence/r14-claude/release-gate-clip-from-pr12-mpdecimate-zero.txt) |

The committed [probe](evidence/r14-claude/probe.mjs) collected the browser data. Run these commands from `doc/verification/evidence/r14-claude` with Python 3 and FFmpeg 7.1 to reproduce the summaries and video checks.

```sh
for lane in pend-gpu pend-sw; do
  python3 analyze.py "$lane-probe.json" "$lane.mp4" a:0:5,b:5:10,c:10:15,d:15:20 |
    diff -u "$lane-analysis.json" -
done

for clip in *.mp4; do
  ffprobe -v error -select_streams v:0 -count_frames \
    -show_entries stream=r_frame_rate,avg_frame_rate,duration,nb_frames,nb_read_frames \
    -of default=nw=1 "$clip"
  ffmpeg -loglevel error -i "$clip" -map 0:v:0 -f framemd5 -
  ffmpeg -loglevel error -nostats -progress pipe:1 -i "$clip" -map 0:v:0 \
    -vf mpdecimate=hi=0:lo=0:frac=0 -vsync 0 -f null -
done
```

The video checks ran on `core.cyc-nuc-002`. The zero-threshold logs record the final `frame` and `progress` lines.

## Cross-repo summary (R14, Claude verifier)

Reference: `isaac` @ fd987ab, `omniverse_web_viewer` @ 364b39a, `isaac_physics_test` @ 9c08bed (main, includes the shared difference record).
Targets (main at the time of the check): gazebo @ f7f9055, mujoco @ 334778f, gazebo_web_viewer @ 1d594ee (= tag `v0.1.0-rc2`), mujoco_web_viewer @ 2d1aee5 (= tag `v0.1.0-rc2`), gazebo_physics_test @ f2b1f7c, mujoco_physics_test @ 8ccfb92.
Hosts: core.cyc-nuc-001 (Gazebo), core.cyc-nuc-002 (MuJoCo). Browser: Playwright Chromium, headed on Xvfb, hardware WebGL through `/dev/dri` (plus a SwiftShader lane on MuJoCo). PRESENT/FIXED means I ran it on a NUC unless marked "source read". False PASS is treated as worse than false FAIL.

| Area | gazebo | mujoco | Verdict |
|---|---|---|---|
| Default flow, no viewer override (rc2 removed first, real pull) | PASS: digest `sha256:705cca7a…` (label rev 1d594ee) | PASS: digest `sha256:46232ddd…` (label rev 2d1aee5) | `just docker run -t stream -d`, up, browser motion, warehouse_pushback driven by `/cmd_vel`, `just docker stop` leaves nothing |
| Viewer pull failure | FIXED: rc 1, both images named, no container left | FIXED: rc 1, stream stopped (Exited 143); the stopped container stays until `just docker stop` | |
| Pendulum framing | FIXED: swing clearly visible | FIXED | |
| warehouse_pushback driven by `/cmd_vel` | FIXED: robot y −1.150 → −0.080 m, pallet_0 +0.140 m | FIXED: robot 2.847 m, floor pallet x 1.45 → 3.425 m; requires `MJ_IO_PLUGIN=mjviz.ros:setup_ros`, documented only in `example/README.md` | |
| Physics re-run (A-212, B-218, D1, load, planar `/cmd_vel`, C-221 artic) | PASS, measurement blocks bit-identical to committed | PASS, identical apart from timestamps | B-218 carried/failed brackets sit below √(2μgL) = 2.078 / 3.285 m/s: Gazebo [1.974, 2.026] and [3.039, 3.121] (2.5–7.5 % low), MuJoCo [1.922, 1.974] and [3.039, 3.121] (5–7.5 % low); both pass only on the 10 % tolerance |
| `record_demo` 60 fps | FIXED: 60/1, every frame distinct | FIXED; REPRODUCE §3 `--video` commands fail without `imageio_ffmpeg` in the image | |
| Low distinct-fps clips | Original observations suggest static scenes and threshold effects | Hardware pendulum: 57.5 canvas changes/s vs 58.0 WS state changes/s. SwiftShader with probe: 35.8 vs 57.2/s | See the pendulum summaries and warehouse observations below |
| SIM_DIFFERENCES.md | Byte-identical at the re-read revisions below | MuJoCo planar `/cmd_vel` PASS is recorded; sync is in `ci-rollup` needs in all three repos | Open: D1 row alignment and missing Isaac “no counterpart” rows |
| Process (36 PRs since R11) | all linked to an issue, noreply author/committer, 0 added code comments | same | mujoco_physics_test #64 (C-221 artic) has no result video |

### Low distinct-frame clips

Method (both engines): a Playwright init script runs before page scripts, forces `preserveDrawingBuffer`, hashes a downsampled canvas readback inside every `requestAnimationFrame` callback and logs rAF timestamps; it wraps `WebSocket` and counts messages whose pose/qpos payload changed (Gazebo: protobuf header removed before hashing). The committed pendulum videos contain 60 fps x11grab footage. The analysis bins decoded frame hash changes and `mpdecimate` counts per window.

The following warehouse tables and published warehouse clip counts are original verifier observations. Their source recordings and probe logs are absent from this PR, so whether either warehouse decoded-frame hash column came from a lossless capture is unverified. The Gazebo release-gate measurements below are also verifier observations.

Gazebo warehouse_pushback, README drive (live, rc2):

| Window | rAF/s | WS msgs/s | pose changes/s | distinct canvas/s | decoded hash changes/s | mpdecimate/s |
|---|---:|---:|---:|---:|---:|---:|
| idle before command | 60 | 54 | 0 | 0 | 0 | 0–2 |
| driving | 54–62 | 44–56 | 40–54 | 34–52 | 40–54 | 28–46 |
| pushing pallets | 60 | 48–58 | 44–56 | 0–8 (half-res) | 24–46 | 0 |
| idle after zero Twist | 60 | ~54 | 0 | 0 | 0 | 0 |
| whole clip | 59.6 | 53.4 | 24.1 | 8.9 | 19.1 | 6.1 |

MuJoCo warehouse_pushback, hardware WebGL:

| Window | rAF/s | WS msgs/s | distinct canvas/s | decoded hash changes/s | mpdecimate/s |
|---|---:|---:|---:|---:|---:|
| idle start | 59.9 | 58.3 | 0.0 | 0.7 | 0.4 |
| driving | 60.0 | 58.4 | 58.0 | 58.2 | 43.8 |
| idle end | 59.9 | 58.5 | 0.4 | 0.0 | 0.0 |
| whole clip | 59.9 | 58.4 | 18.0 | 18.0 | 13.5 |

- **Warehouse observations suggest that idle intervals and small motion lowered the clip-wide distinct-frame rates.** The published clips binned per 0.5–1 s show 0 before the command, 34–60 while driving and 0 after the stop (gazebo #32: 0 for 2 s, 12/60/56/56/34, then 0 for 5.5 s; mujoco #33 per second 1, 0, 18, 36, 36, 37, 18). During driving, the observed canvas change rate rose with the pose change rate. In Gazebo the pallet push itself is a few pixels at the default camera distance, so `mpdecimate` drops it (0/s) while exact hashes still change 24–46/s.
- **Viewer release-gate clips: the reported default mpdecimate counts are consistent with threshold effects on a small or decaying pendulum swing.** Live with the same rc2 images: the Gazebo verifier observed 56.8 distinct canvas renders/s (WS 58.3/s, rAF 60.0/s, decoded hash changes 55.2/s); MuJoCo canvas changes 57–58/s throughout while the mean per-pixel change falls from 0.214 to 0.027 and mpdecimate falls from 45.4 to 11.4/s. The MuJoCo #12 clip has 360 unique decoded frame hashes.
- **SwiftShader with the probe** produced 35.8 distinct canvas frames/s against 57.2 WS state changes/s. This measurement includes the probe’s canvas readback.
- Physics law clips: every frame is distinct because the on-screen telemetry text changes every frame, so the distinct-frame metric cannot detect a frozen scene there. Measure on a crop without the HUD.

### SIM_DIFFERENCES.md (shared record) state

The first checks below describe the record at the original target revisions. The re-read records the subsequent fixes.

- Merged in all three repos (gazebo_physics_test #69–#71, mujoco_physics_test #69–#71, isaac_physics_test #43–#45); byte-identical (sha256 `e61300eeef218fc3bd5a86b9794550424b4a6231b6dbe66706d8b3a82c3d31e2`); README and COMPARISON link the three copies; all 101 pinned evidence links resolve; `tools/check_sim_differences.py` passes in all three.
- **Sync gate at the original revisions:** the peer comparison step runs with `continue-on-error: true`, and the `sim-differences-sync` job is not in `ci-rollup` `needs` in any of the three repos. A diverging copy merges green.
- **D1 rows compare different cases.** Rows are matched by index, but Gazebo's `D1.json` interleaves noFF/FF per stiffness while MuJoCo lists the four noFF cases first. `control_lag_1` therefore puts Gazebo 10 kN/m FF (1.4e−12, law "< 0.08") next to MuJoCo 100 kN/m noFF (2.53) and Isaac 100 kN/m (2.40). Rows `control_lag_1..6`, `backoff_1..6` and `cube_travel_1..6` are not cross-engine comparisons. Fix: key rows by (stiffness, lane).
- **MuJoCo planar `/cmd_vel` at the original revisions.** The record pins MuJoCo c973e30, before mujoco_physics_test #65 merged the ROS lane inside `exp_planar_drive.py`. The `planar-cmd-vel` row shows MuJoCo N/A, and no MuJoCo result file exists for it to cite.
- **Isaac items with no counterpart are not recorded at all**: `verify_decomp_pocket`, `verify_real_pallet_insertion`, `verify_pallet_entry_map`, `verify_real_asset_collision`, `verify_collision_import`, `verify_import_fidelity`, `verify_urdf_mesh_collision_path`, `velocity_test.py` (Model B wheel), `exp_modela_usd_stability.py`, the OpenBase `cmd_vel_planar_*` scripts as a dynamic-contact lane, and warehouse_pushback. Each needs a row saying "no counterpart" with the reason.

**Re-read after the check (main at gazebo_physics_test cea6e90, mujoco_physics_test a5496fa, isaac_physics_test 64f540e):** the record was updated while this verification ran (R15B/R16 PRs). The three copies are again byte-identical (sha256 `78710a2711e26beede43737d8f944bf86d17eb7c03fbf01c9c0cadc9350789a3`); `sim-differences-sync` is now in `ci-rollup` `needs` in all three repos (enforced); the `planar-cmd-vel` row now carries MuJoCo PASS from a MuJoCo ROS trace (e2b94c3). Still open at those revisions: the D1 rows remain index-matched (`control_lag_1` still compares Gazebo FF 1.4e−12 with MuJoCo/Isaac noFF), and the uncovered Isaac items above still have no rows.

### Safety finding: default ROS/Gazebo isolation

On both NUCs, `/cmd_vel` traffic crossed between unrelated stacks on the shared subnet. On core.cyc-nuc-001 the warehouse robot had already been driven (y = −0.086 m, pallet_0 at 0.634 m) before I published anything; on core.cyc-nuc-002 a foreign `ros_gz_bridge` subscriber appeared on `/cmd_vel`, so my first 6 s publish on domain 0 probably reached another machine's Gazebo robot. Source: both sims run the container on the host network (`setup.toml` `[network] mode = "host"`, gazebo line 133, mujoco line 35), and no file in either repo sets a default `ROS_DOMAIN_ID`, `ROS_AUTOMATIC_DISCOVERY_RANGE` or `GZ_PARTITION` (in the running stream containers they were unset/0, SUBNET and unset). gazebo `README.md:51` asks for a distinct partition and domain only for multiple instances; the mujoco ROS example uses a fixed `ROS_DOMAIN_ID=37`. `checkout_identity.sh isolate` only isolates image and project names. Any warehouse evidence recorded on this shared network around the same time (including other verifiers' runs) may have been driven by a foreign publisher and should be cross-checked. After setting a private domain and partition no foreign motion appeared. Fix: have `isolate` write a unique `ROS_DOMAIN_ID`/`GZ_PARTITION` (or `ROS_AUTOMATIC_DISCOVERY_RANGE=LOCALHOST`) into `.env.local`, and say so in the quick start and in the example drive commands.

### R11 gaps, re-checked

| # | R11 gap | Status | Evidence |
|---|---|---|---|
| 1 | Default viewer pin not published | FIXED (rc2; final `v0.1.0` still not cut) | default-flow runs |
| 2 | Failed viewer pull leaves the sim running | FIXED | rollback logs |
| 3 | GPU/WebGL and host `curl` undocumented | FIXED (gazebo README 88–90, mujoco README 10–12) | source read |
| 4 | Pendulum motion barely visible | FIXED | pendulum clips |
| 5 | Warehouse robot not drivable / 24 fps clips | FIXED (MuJoCo needs the IO-plugin line) | warehouse clips |
| 6 | `record_demo` and #45/#47 clips not 60 fps | FIXED | physics video table |
| 7 | MuJoCo experiment ImportError | FIXED; REPRODUCE §3 `--video` still fails (`imageio_ffmpeg`) | mujoco physics logs |
| 8 | Planar chassis without ROS `/cmd_vel` | PARTIAL: Gazebo body hangs 25 mm above the ground with gravity off (no contact); MuJoCo publishes and subscribes in one process on a P-P-R chain with floor collision off. Isaac drops OpenBase onto the ground and is driven by an external 10 Hz publisher | source read + re-run |
| 9 | C-221 artic never run | FIXED (Gazebo informational, MuJoCo PASS, Isaac ERROR) | re-run |
| 10 | Frame lacks `physics_step`/`stamp_estimated` | MuJoCo FIXED; Gazebo PARTIAL: fields exist, but sensor frames always carry `physics_step=None`, no in-repo loop passes a step, and untimed readers without a step are accepted (Isaac raises, `output_hub.py:142-143`) | source read |
| 11 | Viewer release not gated on a real producer | FIXED: gazebo `chromium-e2e --require-live-picture` with real `gz sim` producer gates `publish-image`; mujoco builds a real stream image, but pinned to mujoco 065da2a (parity-r2), not current main | source read |
| 12 | `script/test`, pre-push, scope groups, GUI runtime test, upstream tracking bot, release-tree check, UID matrix, linters, CONTRIBUTING/PR template/dependabot | STILL OPEN (out of R12 scope) | source read |
| 13 | Docs: differences from official image, stopping a driver, cache table, physics ADRs/CONTEXT | STILL OPEN | source read |
| 14 | Docker `base` UID-probe stage | STILL OPEN | Dockerfile |
| 15 | Viewer tag-shape check, changed-scope selection, release-blocked report | MuJoCo tag-shape check FIXED; changed-scope selection and release-blocked report STILL OPEN | [`release_version.sh`](../../script/ci/release_version.sh), workflows |
| 16 | Viewer status-transition e2e | PRESENT (gazebo `mock.mjs` stalled→ended, mujoco `scene.mjs` stalled) | source read |
| 17 | mujoco_web_viewer arm64 runtime | PRESENT, and already present at R11 (f16d2ce): the R11 Claude claim was a false FAIL | workflow |
| 18 | Collision approximation / fork insertion experiments | STILL OPEN (asset layer, out of scope) | — |
| 19 | A-212/D1 time series in result JSON; load `payload_gap` metric; experiments in CI; mujoco integration tests; Model B wheel | STILL OPEN | result JSON, ci.yaml |
| 20 | Codex: Isaac B-218 pitch, aligned D1 traces, timed planar trajectory | STILL OPEN (no new Isaac runs) | isaac_physics_test |
| 21 | Process: PRs without issue, non-60 fps screen PRs | FIXED for all PRs since R11, except mujoco_physics_test #64 without video | PR audit |
| 22 | Codex: host override, two isolated instances and stop in the published-image integration job | STILL OPEN: `stream_visual_e2e.sh` runs one instance with the pinned image | source read |
| 23 | Codex: per-example canvas/state checks in CI (camera_bot, warehouse actuation) | STILL OPEN: CI visual e2e uses the pendulum only; warehouse actuation checked only in PR evidence and here | source read |
| 24 | Codex: D1-viz media paired with simulation timestamps | PARTIAL: law clips now render one frame per 1/60 s of simulated time with an on-screen sim-time HUD; no separate timestamp track | physics clips |
| 25 | Claude: MuJoCo D1 back-off at k = 1e7 noise-dominated | STILL OPEN: contact back-off 0.000607 mm vs predicted 0.000499 mm (+22 %), passes via the absolute allowance | MuJoCo `D1.json` |
| 26 | Claude: PR #52 cites Harmonic "8.15.0" | not a repo defect; repo docs and results say gz-sim 8.11.0 (re-run: 8.11.0 / gz-physics 7.6.0) | result JSON |
| 27 | Claude: MuJoCo viewer checker floor texture and one 404 per page load | STILL OPEN: no viewer code change since R11 except the release gate (no builtin-texture support in `apps/`/`packages/`); not re-checked visually | git log, source read |

No gap was found REGRESSED.

Ranked open items (fix first at the top)
1. Default ROS/Gazebo isolation (cross-host `/cmd_vel` leakage) in both sims.
2. SIM_DIFFERENCES: re-key D1 rows and add "no counterpart" rows.
3. Planar `/cmd_vel` lanes in contact with the ground and driven by an external publisher, like Isaac.
4. Gazebo `Frame.physics_step` filled from the simulation iteration.
5. MuJoCo: document `MJ_IO_PLUGIN=mjviz.ros:setup_ros` in the top-level README; ship `imageio_ffmpeg` (or document the venv) for REPRODUCE §3.
6. Gazebo warehouse_pushback default camera framing (the push is a few pixels).
7. mujoco_web_viewer real-producer gate pinned to an old simulator commit.
8. The CI/hygiene/docs parity items (#12–#15, #19).
