# 嵌入式 MuJoCo 场景

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

此示例将共享查看器与 mj-core 嵌入场景面板。先启动模拟器流，再构建并运行示例。打开 http://localhost:8080。可用 EXAMPLE_PORT 修改静态服务端口。

```bash
docker build --target example -t mujoco-viewer-example .
docker run --rm --network host -e MJ_WS_HOST=127.0.0.1 -e EXAMPLE_PORT=8080 mujoco-viewer-example
```
