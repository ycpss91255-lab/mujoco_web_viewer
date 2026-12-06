# MuJoCo Web Viewer

[繁體中文](doc/README.zh-TW.md) · [简体中文](doc/README.zh-CN.md) · [日本語](doc/README.ja.md)

## How it works

This static browser sidecar connects to the [MuJoCo simulator](https://github.com/ycpss91255-lab/mujoco) over `mjviz.v1`. It loads the simulator's MJCF and assets into MuJoCo 3.12.0 WASM, applies streamed joint and mocap state with `mj_kinematics`, and draws the geoms in Three.js. The simulator runs the physics. The viewer container serves static files and requires no GPU.

## Quick start

Start the simulator's `stream` service, then build and launch the viewer on the same network.

```bash
docker build --target runtime -t mujoco-web-viewer .
docker run --rm --network host -e MJ_WS_HOST=127.0.0.1 -e MJ_WS_PORT=9010 mujoco-web-viewer
```

Open `http://localhost:5173`. The browser itself must reach the simulator address. For remote browsers, set `MJ_WS_HOST` to a DNS name or IPv4 address reachable from the browser. Use drag to orbit and scroll to zoom. The overlay shows connection and scene status and counts malformed frames.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `MJ_WS_HOST` | `127.0.0.1` | Simulator host. Allows ASCII letters, digits, periods and hyphens. |
| `MJ_WS_PORT` | `9010` | Simulator HTTP and WebSocket port from 1 to 65535. |
| `MJ_WS_AUTH_KEY` | empty | Simulator WebSocket key, at most 256 characters from `A–Z a–z 0–9 . _ ~ -`. |
| `SERVE_PORT` | `5173` | Static server port from 1 to 65535, or `tcp://host:port`. |

A YAML file mounted at `/etc/host.yaml` can override the simulator host with `network.public_ip`. See [host.yaml.example](config/host.yaml.example). The runtime injects settings at startup and ignores URL query options. Because the browser sends the auth key, anyone who can fetch the served bundle can read it. Restrict access to the static server when using a key.

## Multi-instance

Assign each viewer its own `SERVE_PORT`. Each browser connects directly to the simulator address supplied at startup.

## Compatibility

The stream protocol and MuJoCo version are fixed at `mjviz.v1` and 3.12.0. The browser needs WebGL 2.

## CI and releases

CI checks attribution, the Docker build, and Chromium against the test stream. Release tags publish a runtime image to GHCR.

### PR checklist

- [ ] Start the real simulator stream and run `MJ_REAL_ORIGIN="http://127.0.0.1:$MJ_WS_PORT" bash script/ci/record_demo.sh` locally.
- [ ] Attach `.demo-artifacts/demo.mp4` with `gh pr create --attach` or `gh pr edit --attach`. Name the simulator and model in the PR.

## Development and tests

Use Node.js 24. Run `npm ci`, then `npm run dev`. Vite development mode accepts `host`, `port` and `authKey` query options. Run `npm test` for the protocol, WASM, runtime configuration and CI checks. See [TEST.md](doc/test/TEST.md) for Chromium, Docker stages and demo recording.

The simulator consumes prepared MJCF and assets from the shared asset conversion layer. The viewer fetches those files from its model endpoint.

[Changelog](doc/changelog/CHANGELOG.md) · [Organization setup](doc/ORG_SETUP.md)
