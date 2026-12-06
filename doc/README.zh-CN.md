# MuJoCo 网页查看器

[English](../README.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md)

## 工作原理

此静态网页服务通过 `mjviz.v1` 连接 MuJoCo 模拟器。浏览器使用 MuJoCo 3.12.0 WASM 加载同一份 MJCF 和资源，以 `mj_kinematics` 应用串流中的关节与 mocap 状态，再通过 Three.js 绘制几何体。物理仿真由模拟器执行，查看器容器无需 GPU。

## 快速开始

启动模拟器的 `stream` 服务后，在同一网络运行以下命令。

```bash
docker build --target runtime -t mujoco-web-viewer .
docker run --rm --network host -e MJ_WS_HOST=127.0.0.1 -e MJ_WS_PORT=9010 mujoco-web-viewer
```

打开 `http://localhost:5173`。浏览器必须能够访问模拟器地址。拖动可旋转视角，滚动可缩放。页面显示连接状态及丢弃的异常帧数。

## 配置

| 变量 | 默认值 | 用途 |
| --- | --- | --- |
| `MJ_WS_HOST` | `127.0.0.1` | 模拟器的 IPv4 地址或 DNS 名称 |
| `MJ_WS_PORT` | `9010` | HTTP 和 WebSocket 共用端口 |
| `MJ_WS_AUTH_KEY` | 空 | WebSocket 验证密钥 |
| `SERVE_PORT` | `5173` | 静态服务端口 |

`/etc/host.yaml` 的 `network.public_ip` 可以覆盖主机地址。生产版在启动时注入设置，并忽略网址查询参数。能读取网页程序的人也能读取密钥，使用密钥时请限制静态服务的访问范围。

## 多个实例

为每个查看器设置不同的 `SERVE_PORT`。浏览器会直接连接各查看器启动时指定的模拟器地址。

## 兼容性

串流协议为 `mjviz.v1`，MuJoCo 版本为 3.12.0，浏览器需要 WebGL 2。

## CI 和发布

CI 检查提交署名、Docker 构建，以及 Chromium 连接测试串流的结果。发布标签会向 GHCR 发布运行镜像。

### PR 检查清单

- [ ] 启动真实模拟器串流，在本地运行 `MJ_REAL_ORIGIN="http://127.0.0.1:$MJ_WS_PORT" bash script/ci/record_demo.sh`。
- [ ] 使用 `gh pr create --attach` 或 `gh pr edit --attach` 附上 `.demo-artifacts/demo.mp4`，并在 PR 说明模拟器和模型。

## 开发与测试

使用 Node.js 24，运行 `npm ci`、`npm run dev` 和 `npm test`。开发模式支持 `host`、`port`、`authKey` 查询参数。Chromium、容器测试和演示视频见 [TEST.md](test/TEST.md)。

模拟器使用统一资源转换流程输出的 MJCF 和资源，查看器从模拟器下载这些文件。

[更新日志](changelog/CHANGELOG.md) · [组织设置](ORG_SETUP.md)
