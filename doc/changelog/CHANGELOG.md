# Changelog

## Unreleased

- Show the simulator host and port while connecting and start stall detection after the first usable scene frame.
- Check real simulator rendering against a current MuJoCo stream image and verify runtime deployment on AMD64 and ARM64.
- Check that every image setting is documented and record the viewer delivery architecture.

- Hide the connection overlay when a scene is live and detect stalled streams.
- Default the viewer to port 5174 and add the embedded scene example.
- Verify deployment, the real simulator picture, and tag provenance before publishing.

- Add the MuJoCo 3.12.0 WASM viewer for the `mjviz.v1` stream with authenticated reconnects and model reloads.
- Ship a static, GPU-free container with startup configuration and a full-screen Three.js scene.
- Add protocol and Chromium tests plus PR demo recording and merge-queue checks.
