# 組み込み MuJoCo シーン

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

共有ビューアーと mj-core をシーンパネルに組み込みます。先にシミュレーターの配信を開始し、例をビルドして実行します。http://localhost:8080 を開きます。配信ポートは EXAMPLE_PORT で変更できます。

```bash
docker build --target example -t mujoco-viewer-example .
docker run --rm --network host -e MJ_WS_HOST=127.0.0.1 -e EXAMPLE_PORT=8080 mujoco-viewer-example
```
