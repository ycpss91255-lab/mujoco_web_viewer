# Changelog

## [Unreleased]

### Added

- Add the MuJoCo 3.12.0 WASM viewer for the `mjviz.v1` stream with authenticated reconnects and model reloads.
- Ship a static, GPU-free container with startup configuration and a full-screen Three.js scene.
- Add the embedded scene example.
- Add protocol and Chromium tests, PR demo recording, and merge-queue checks.
- Document viewer prerequisites in all four README languages and add the Apache 2.0 license.

### Changed

- Show the simulator host and port while connecting. Hide the connection overlay when a scene is live and start stall detection after the first usable scene frame.
- Default the viewer to port 5174.
- Check real simulator rendering against a current MuJoCo stream image and verify runtime deployment on AMD64 and ARM64.
- Verify deployment, the real simulator picture, and tag provenance before publishing.
- Check that every image setting is documented and record the viewer delivery architecture.

### Fixed

- Include unexecuted shell scripts in the CI coverage total and enforce a 40% floor.
