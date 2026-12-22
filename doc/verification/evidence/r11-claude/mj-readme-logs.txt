== host: core.cyc-nuc-002  repo: ycpss91255-lab/mujoco @ b5acbc6 Merge pull request #13 from ycpss91255-lab/feat/r10-viewer-fps
== just docker run -t stream -d  (MJ_VIEWER_IMAGE unset, default pin)
./script/run.sh "$@"
 Container mujoco-readme-mj-e36f75e04453-stream-1  Creating
 Container mujoco-readme-mj-e36f75e04453-stream-1  Created
 Container mujoco-readme-mj-e36f75e04453-stream-1  Starting
 Container mujoco-readme-mj-e36f75e04453-stream-1  Started
Error response from daemon: failed to resolve reference "ghcr.io/ycpss91255-lab/mujoco_web_viewer:0.1.0": ghcr.io/ycpss91255-lab/mujoco_web_viewer:0.1.0: not found
[viewer] Could not pull ghcr.io/ycpss91255-lab/mujoco_web_viewer:0.1.0 (pinned image: ghcr.io/ycpss91255-lab/mujoco_web_viewer:0.1.0). Set MJ_VIEWER_IMAGE to an available MuJoCo viewer image.
error: Recipe `run` failed on line 93 with exit code 1
== just docker run -t stream -d  (MJ_VIEWER_IMAGE=...:0.1.0-rc1)
./script/run.sh "$@"
 Container mujoco-readme-mj-e36f75e04453-stream-1  Creating
 Container mujoco-readme-mj-e36f75e04453-stream-1  Created
 Container mujoco-readme-mj-e36f75e04453-stream-1  Starting
 Container mujoco-readme-mj-e36f75e04453-stream-1  Started
4b507656922b1b987569c576ae800b47e3af3fef39ef3fc960f69d5a27375553
== just docker stop
./script/stop.sh "$@"
 Container mujoco-readme-mj-e36f75e04453-stream-1  Stopping
 Container mujoco-readme-mj-e36f75e04453-stream-1  Stopped
 Container mujoco-readme-mj-e36f75e04453-stream-1  Removing
 Container mujoco-readme-mj-e36f75e04453-stream-1  Removed
== bash script/ci/stream_smoke.sh (first attempt, no curl on host)
script/ci/stream_smoke.sh: line 35: curl: command not found  (rc=127)
== bash script/ci/stream_smoke.sh (python curl shim on PATH)
okmjviz.v1 qpos changed over 0.258 sim seconds
Stopping one checkout removed its viewer and left the second checkout running
== bash script/ci/headless_smoke.sh --check-frozen  (rc=0)
Ctrl-C stopped just run scene and its container workload
MuJoCo stepping: time=0.002000
MuJoCo stepping: time=0.100000
^CFrozen physics installed
    raise RuntimeError("Headless scene did not advance simulation time")
RuntimeError: Headless scene did not advance simulation time
== just docker build -t test
"display":"verification: all 6 step(s) of target 'test's verification stage were CACHED (bats, pip, shellcheck x2, hadolint, ln) -- nothing ran in this invocation, so this build is not evidence that the checks pass. Re-run with --no-cache to execute them.
== just docker run -t test -- bash script/ci/unit.sh
49 passed in 9.35s
