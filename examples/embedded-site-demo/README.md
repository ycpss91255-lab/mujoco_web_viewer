# Embedded MuJoCo scene

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

This example uses the shared viewer renderer and mj-core inside a scene panel. Start a simulator stream first, then build and run the example. Open http://localhost:8080. Set EXAMPLE_PORT to change the static port.

```bash
docker build --target example -t mujoco-viewer-example .
docker run --rm --network host -e MJ_WS_HOST=127.0.0.1 -e EXAMPLE_PORT=8080 mujoco-viewer-example
```
