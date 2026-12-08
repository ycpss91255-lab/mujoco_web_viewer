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

`release_gate_workflow.bats` runs in `devel-test` with PyYAML. It checks `main.yaml` and mutated copies. The five prerequisite jobs and rollup steps are pinned in `script/ci/release_gate_jobs.yaml`. Publishing jobs must depend on a successful rollup. This includes mutating `gh api` calls and reusable workflow calls with secrets or write permissions. Jobs that only run read-only `gh api` calls with no write permissions, containers, services, or execution overrides can run without rollup, as can reusable workflow calls with no secrets or write permissions. Update the pinned definitions alongside intentional gate changes.

**What this cannot see.** The checker inspects `main.yaml`, recognizes structural condition forms, and probes one stable tag and one RC tag. Coverage ends at the workflow boundary. Driver behavior, called workflows and actions, other workflow files, and GitHub settings are outside this check.

The in-image browser checks use an authenticated fixture to verify the configured dial target, ignored query overrides, slow initial and replacement model loads, stall recovery, and visible motion. The example check also locates the canvas in its scene panel. CI runs the deployment smoke on native Linux AMD64 and ARM64 runners. It creates an isolated compose project and checks the configured environment, index, process parentage and SIGTERM shutdown.

The hosted real-stream check builds the pinned MuJoCo checkout's `stream` stage, starts the idle container, and runs `mj-up stream` in it. Chromium verifies that the bundled pendulum renders and moves. Reproduce the gate with the same simulator revision used by [the workflow](../../.github/workflows/main.yaml).

```bash
docker build --build-arg TEST_TOOLS_IMAGE=test-tools:v0.43.0-rc9 --target stream -t mujoco-stream:viewer-ci <pinned-mujoco-checkout>
npx playwright install --with-deps chromium
bash script/ci/real-stream-container.sh mujoco-stream:viewer-ci
```

When updating the pin, run `git ls-remote https://github.com/ycpss91255-lab/mujoco refs/heads/main`, replace the simulator checkout's `ref` in the `chromium-e2e` job and the expected SHA in `test/ci.test.mjs`, and rerun the real-stream check against that checkout before submitting the change.

Set `VIEWER_IMAGE` to reuse an existing viewer runtime image.

## PR checklist

- [ ] Run the real-stream check in recording mode. It pauses the simulator process, waits for the stall message, then resumes it. The recorder verifies image motion, duration, size and distinct frames and saves MP4 and GIF in `.demo-artifacts/`.
- [ ] Attach the MP4 with the authenticated GitHub CLI. Reference `./demo.mp4` in the body, describe the model and its visible motion, and confirm the video plays inline.

```bash
python3 -m venv /tmp/mj-viewer-venv
/tmp/mj-viewer-venv/bin/pip install -r ../mujoco/requirements.txt
RECORD_DEMO=1 MJ_PYTHON=/tmp/mj-viewer-venv/bin/python bash script/ci/real-stream.sh ../mujoco
gh pr create --body-file pr-body.md --attach .demo-artifacts/demo.mp4
```

To record an already-running local simulator instead, point `MJ_REAL_ORIGIN` at its HTTP origin, set `MJ_DEMO_PID` to its local process ID, and run `bash script/ci/record_demo.sh`. Set `MJ_WS_AUTH_KEY` when the stream requires it.
