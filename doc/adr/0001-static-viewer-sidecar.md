# 0001. Deliver the MuJoCo viewer as a static sidecar

**Status** Accepted

## Context

The MuJoCo development container needs to expose a live scene to a browser. The simulator's `stream` stage owns physics and the `mjviz.v1` contract. It serves MJCF and assets over HTTP and sends the hello, model changes, and state over WebSocket on the same port. The viewer consumes that contract and uses MuJoCo WASM for kinematics and Three.js for rendering. The browser handles rendering and the viewer container serves static files without a GPU.

## Decision

Keep the viewer in its own repository and release the `runtime` stage as a versioned GHCR image. The simulator's stream post-run hook starts the pinned `ghcr.io/ycpss91255-lab/mujoco_web_viewer:0.1.0` image when available. Operators can set `MJ_VIEWER_IMAGE` in the simulator checkout to use another viewer build. Advance the pin in the simulator repository after publishing a compatible viewer. The simulator repository owns the hook and its teardown.

The Dockerfile builds the standalone scene in `scene-build`. The `runtime` stage serves the compiled app on port 5174 and renders the browser's connection settings into its assets at startup. The `devel` stage provides Vite with source and development dependencies. The `example` stage serves the embedded scene app on port 8080. The test stages check runtime hardening, build-time browser behavior, and embedding. Continuous integration also checks deployment on AMD64 and ARM64 and renders a scene from the pinned simulator stream image.

## Consequences

The viewer release can be built and deployed independently. Protocol changes originate in the simulator and require compatibility checks with the viewer. Each browser connects to the simulator's HTTP and WebSocket port directly, so its configured host needs to be reachable from the browser. Both transports share one port. The standalone and embedded layouts have separate builds.
