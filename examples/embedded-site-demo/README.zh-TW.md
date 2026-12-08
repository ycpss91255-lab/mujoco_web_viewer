# 嵌入式 MuJoCo 場景

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

此範例將共用檢視器與 mj-core 嵌入場景面板。先啟動模擬器串流，再建置並執行範例。開啟 http://localhost:8080。可用 EXAMPLE_PORT 修改靜態服務連接埠。

```bash
docker build --target example -t mujoco-viewer-example .
docker run --rm --network host -e MJ_WS_HOST=127.0.0.1 -e EXAMPLE_PORT=8080 mujoco-viewer-example
```
