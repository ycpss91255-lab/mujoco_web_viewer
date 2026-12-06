# Tests

Run the protocol, WASM client, runtime injection, and CI policy tests with Node.js 24.

```bash
npm ci
npm test
npm run build
```

Run both Docker test stages. The development test stage needs the base test tools image available from the base build workflow or built locally.

```bash
docker build --target devel-test --build-arg TEST_TOOLS_IMAGE=test-tools:v0.43.0-rc9 .
docker build --target runtime-test .
```

Run Chromium against a test-only authenticated `mjviz.v1` endpoint and the runtime image.

```bash
npx playwright install --with-deps chromium
bash script/ci/e2e.sh
```

The test selects free ports, ignores URL overrides in the built app, and checks visible pendulum motion. Set `VIEWER_IMAGE` to reuse an existing runtime build.

## PR checklist

- [ ] Start the real simulator's Docker `stream` stage with a model that moves. Set `MJ_REAL_ORIGIN` to its HTTP origin with the selected port, and export `MJ_WS_AUTH_KEY` if the stream requires it.
- [ ] Run `bash script/ci/record_demo.sh` locally. It checks visible motion in Chromium and verifies duration, size, and distinct frames before saving `.demo-artifacts/demo.mp4` and `.demo-artifacts/demo.gif`.
- [ ] Attach the MP4 from your authenticated GitHub CLI. Describe the simulator, model, and visible motion in the PR, and confirm the video plays inline.

```bash
gh pr create --body-file pr-body.md --attach .demo-artifacts/demo.mp4
gh pr edit "$PR_NUMBER" --body-file pr-body.md --attach .demo-artifacts/demo.mp4
```
