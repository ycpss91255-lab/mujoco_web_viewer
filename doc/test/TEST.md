# Tests

Use Node.js 24 for the protocol, WASM client, configuration and workflow checks.

```bash
npm ci
npm test
npm run build
```

Run the Bats suite with the shell coverage gate, the lean runtime smoke, and the browser build stages. The development test uses the base workflow's test tools image.

```bash
docker build --target devel-test --build-arg TEST_TOOLS_IMAGE=test-tools:v0.43.0-rc9 .
docker build --target runtime-test .
docker build --target e2e-test .
docker build --target example-test .
bash script/ci/runtime_boot_smoke.sh
```

The in-image browser checks use an authenticated fixture to verify auto-connect, ignored query overrides, stall recovery, and visible motion. The example check also locates the canvas in its scene panel. The deployment smoke creates an isolated compose project and checks the configured environment, index, process parentage and SIGTERM shutdown.

The real-stream acceptance check uses a checkout of the upstream MuJoCo simulator. Install its requirements into a virtual environment, then run its bundled pendulum with the viewer runtime.

```bash
python3 -m venv /tmp/mj-viewer-venv
/tmp/mj-viewer-venv/bin/pip install -r ../mujoco/requirements.txt
npx playwright install --with-deps chromium
MJ_PYTHON=/tmp/mj-viewer-venv/bin/python bash script/ci/real-stream.sh ../mujoco
```

Set `VIEWER_IMAGE` to reuse an existing runtime image.

## PR checklist

- [ ] Run the real-stream check in recording mode. It pauses the simulator process, waits for the stall message, then resumes it. The recorder verifies image motion, duration, size and distinct frames and saves MP4 and GIF in `.demo-artifacts/`.
- [ ] Attach the MP4 with the authenticated GitHub CLI. Reference `./demo.mp4` in the body, describe the model and its visible motion, and confirm the video plays inline.

```bash
RECORD_DEMO=1 MJ_PYTHON=/tmp/mj-viewer-venv/bin/python bash script/ci/real-stream.sh ../mujoco
gh pr create --body-file pr-body.md --attach .demo-artifacts/demo.mp4
```

To record an already-running local simulator instead, point `MJ_REAL_ORIGIN` at its HTTP origin, set `MJ_DEMO_PID` to its local process ID, and run `bash script/ci/record_demo.sh`. Set `MJ_WS_AUTH_KEY` when the stream requires it.
