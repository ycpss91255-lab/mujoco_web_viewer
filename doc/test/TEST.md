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
bash script/ci/record_demo.sh
```

The test selects free ports, ignores URL overrides in the built app, and checks visible pendulum motion. The demo script verifies duration, motion, and size before writing `.demo-artifacts/demo.mp4` and `.demo-artifacts/demo.gif`. Set `VIEWER_IMAGE` to reuse an existing runtime build.

With a running real simulator, give the same test its origin and optional auth key. Use a model with visible motion and supply the port explicitly.

```bash
MJ_REAL_ORIGIN=http://127.0.0.1:<stream-port> bash script/ci/e2e.sh
```
