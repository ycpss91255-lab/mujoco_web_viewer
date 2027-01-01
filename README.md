# MuJoCo Web Viewer

[English](README.md) · [繁體中文](doc/README.zh-TW.md) · [简体中文](doc/README.zh-CN.md) · [日本語](doc/README.ja.md)

Open the browser viewer to watch a running MuJoCo simulation.

## How it works

This static browser sidecar connects to the [MuJoCo simulator](https://github.com/ycpss91255-lab/mujoco) over `mjviz.v1`. It loads the simulator's MJCF and assets into MuJoCo 3.12.0 WASM, applies streamed joint and mocap state with `mj_kinematics`, and draws the geoms in Three.js. The simulator runs the physics. The viewer container serves static files and requires no GPU.

Both `runtime` and `example` serve existing files directly. Deep and unknown paths such as `/some/deep/path` return `index.html` with HTTP 200. A missing asset such as `/assets/missing.js` also returns the page with `Content-Type: text/html`, so browsers reject it as a JavaScript module. Served files and fallback pages include `Cache-Control: no-store`. For paths ending in `.html`, the server strips the suffix and returns an HTTP 301 redirect with no `Cache-Control` header.

See the [viewer architecture decision](doc/adr/0001-static-viewer-sidecar.md).

## Prerequisites

- A WebGL2-capable browser. The viewer is tested in Chromium.
- A running [MuJoCo stream](https://github.com/ycpss91255-lab/mujoco) serving `mjviz.v1` at an address the browser can reach.
- Docker with host networking for the container commands below. To build and run from a checkout with the Quick start commands, install `just` and Docker Compose v2.

## Quick start

Start the simulator stream first, then build and run the viewer. Open http://localhost:5174. Drag to orbit and scroll to zoom. The browser handles both locally, even over the top-left status card. The connection overlay hides when state begins rendering and reappears if updates stall.

```bash
just docker build
just docker run -t runtime -d
```

## Released image

Once the maintainer publishes the first release, pull and run the pinned image. The MuJoCo simulator starts it for detached stream runs with host networking and a per-project name, and removes it on stop. Set `MJ_VIEWER_IMAGE` to override the image, `MJ_SKIP_STREAM_POST_RUN=1` to skip it, or `POST_RUN_DRYRUN=1` to print the launch command. The hook forwards the stream host, port and auth key and mounts `config/host.yaml` read-only when available.

| Git tag | GHCR image |
| --- | --- |
| `v0.1.0` | `ghcr.io/ycpss91255-lab/mujoco_web_viewer:0.1.0` |

```bash
docker pull ghcr.io/ycpss91255-lab/mujoco_web_viewer:0.1.0
docker run --rm -d --network host -e MJ_WS_HOST=192.0.2.10 ghcr.io/ycpss91255-lab/mujoco_web_viewer:0.1.0
```

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `MJ_WS_HOST` | `127.0.0.1` | Simulator host |
| `MJ_WS_PORT` | `9010` | Simulator HTTP and WebSocket port |
| `MJ_WS_AUTH_KEY` | `—` | WebSocket key, 0–256 characters from `[A-Za-z0-9._~-]` |
| `SERVE_PORT` | `5174` | Viewer TCP port or tcp://host:port |
| `EXAMPLE_PORT` | `8080` | Example TCP port or tcp://host:port |
| `VIEWER_HOST_CONFIG` | `/etc/host.yaml` | Host YAML path |
| `VIEWER_APP_DIR` | `/app` | Runtime asset root, used by local tests |
| `VIEWER_EXAMPLE` | `0` | The `example` stage sets `VIEWER_EXAMPLE=1` to serve on `EXAMPLE_PORT` instead of `SERVE_PORT` |
| `HOME` | `/home/user` | Container user home directory |
| `NO_UPDATE_CHECK` | `1` | Disables the static server update check |
| `PLAYWRIGHT_BROWSERS_PATH` | `/opt/playwright` | Chromium location in the browser test image |

If `MJ_WS_HOST` or `MJ_WS_PORT` is unset or empty, the viewer uses the default for that setting (`127.0.0.1` for the host and `9010` for the port).

A mounted host YAML can override the stream host via `network.public_ip`. Set ports through the environment. See the example host configuration. [host.yaml.example](config/host.yaml.example)

## Multi-instance

Use a separate project and checkout per viewer. Set `[project].name` in each `setup.local.toml` and assign distinct stream and viewer ports in each instance’s environment. Embed each viewer’s HTTP URL in a separate iframe as needed.

## Compatibility

| Component | Requirement |
| --- | --- |
| Protocol | mjviz.v1 |
| MuJoCo engine and WASM | 3.12.0 |
| Browser | WebGL2, verified in Chromium |
| Container architecture | Local runtime builds are checked on Linux AMD64 and ARM64. GHCR images are published for AMD64. |

## Known limitations

The protocol and WASM version are fixed. Unsupported MJCF geometry types are omitted. The auth key is readable by anyone who can fetch the served bundle. The browser must reach both the viewer and the simulator.

The first valid pose on a socket starts the stall timer. Reloading a model keeps the timer running from the last pose. A five-second gap between updates shows `stalled`. Sources slower than 0.2 Hz will show this warning between updates. This is the deliberate cost of matching `gazebo_web_viewer` and `omniverse_web_viewer`. A valid pose clears the warning.

## Troubleshooting

For connection refused or timeouts, verify the simulator is running, its `/healthz` endpoint answers, and the browser can reach the configured host and port. For remote browsers, set `network.public_ip` in the mounted host config. Exit 1 on boot indicates an invalid setting or invalid host YAML. Check container logs and open the F12 developer console for browser errors.

Filter the F12 console by `[mjviz]` to see the WebSocket target, hello, model loads, stalls, stream end, disconnects and reconnect attempts. Errors and authentication rejections show the same message as the overlay. The viewer omits the auth key.

## Examples

The `example` stage serves a static page built from the viewer sources. [README](examples/embedded-site-demo/README.md)

## Smoke Tests

```bash
npm ci
npm test
bash script/ci/runtime_boot_smoke.sh
docker build --target e2e-test .
```

## CI and releases

The Chromium job checks visible motion from the real MuJoCo stream. A version tag on main publishes the GitHub Release and its matching GHCR image. To retry a failed image push, manually dispatch the workflow with the existing release tag selected as the ref.

Record the real simulator and its stalled/recovered status locally, then attach the MP4 inline in the PR. Follow the recording checklist. [TEST.md](doc/test/TEST.md#pr-checklist)

## Development and tests

Install Node.js 24, run `npm ci`, then `npm run dev`. Only development mode reads `?host=`, `?port=` and `?authKey=`. The built bundle ignores them and uses its boot configuration. Neither mode reads `?server=`. The simulator consumes prepared assets from the shared asset conversion layer.

[TEST.md](doc/test/TEST.md) · [CHANGELOG](doc/changelog/CHANGELOG.md) · [ORG_SETUP](doc/ORG_SETUP.md)
