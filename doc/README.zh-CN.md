# MuJoCo 网页查看器

[English](../README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

在浏览器中观看运行中的 MuJoCo 仿真。

## 工作原理

此静态网页服务通过 `mjviz.v1` 连接 MuJoCo 模拟器。浏览器使用 MuJoCo 3.12.0 WASM 加载同一份 MJCF 和资源，以 `mj_kinematics` 应用串流中的关节与 mocap 状态，再通过 Three.js 绘制几何体。物理仿真由模拟器执行，查看器容器无需 GPU。

`runtime` 和 `example` 都会直接提供现有文件。对于 `/some/deep/path` 这样的多层路径或未知路径，服务器会以 HTTP 200 返回 `index.html`。如果资源不存在（例如 `/assets/missing.js`），服务器也会返回同一页面，并标明 `Content-Type: text/html`，因此浏览器会拒绝将其作为 JavaScript 模块加载。服务器返回文件或回退页面时会附上 `Cache-Control: no-store`。以 `.html` 结尾的路径会重定向到去掉该后缀的路径，此 HTTP 301 响应不包含 `Cache-Control` 标头。

## 前置条件

- 支持 WebGL2 的浏览器。查看器已在 Chromium 上测试。
- 正在运行的 [MuJoCo 流](https://github.com/ycpss91255-lab/mujoco)，并在浏览器可访问的地址提供 `mjviz.v1`。
- 下方的容器命令需要支持主机网络模式的 Docker。若要从源码按「快速开始」的命令构建和运行，请安装 `just` 和 Docker Compose v2。

## 快速开始

先启动模拟器流，再构建并运行查看器。打开 http://localhost:5174。拖动可旋转视角，滚动可缩放。浏览器在本地处理这些操作，光标停在左上角的状态卡片上时也能操作。开始绘制后状态提示会隐藏，流停滞时会重新出现。

```bash
just docker build
just docker run -t runtime -d
```

## 已发布镜像

维护者发布首版后即可拉取并运行固定版本镜像。模拟器以后台模式启动 stream 时，通过主机网络启动各项目的查看器，并在停止时移除。用 `MJ_VIEWER_IMAGE` 覆盖镜像，用 `MJ_SKIP_STREAM_POST_RUN=1` 跳过启动，或用 `POST_RUN_DRYRUN=1` 显示启动命令。钩子转发流主机、端口和验证密钥，并以只读方式挂载已有的 `config/host.yaml`。

| Git tag | GHCR image |
| --- | --- |
| `v0.1.0` | `ghcr.io/ycpss91255-lab/mujoco_web_viewer:0.1.0` |

```bash
docker pull ghcr.io/ycpss91255-lab/mujoco_web_viewer:0.1.0
docker run --rm -d --network host -e MJ_WS_HOST=192.0.2.10 ghcr.io/ycpss91255-lab/mujoco_web_viewer:0.1.0
```

## 配置

| Variable | Default | Description |
| --- | --- | --- |
| `MJ_WS_HOST` | `127.0.0.1` | 模拟器主机 |
| `MJ_WS_PORT` | `9010` | 模拟器的 HTTP 和 WebSocket 端口 |
| `MJ_WS_AUTH_KEY` | `—` | WebSocket 密钥，长度为 0–256 个字符，仅允许 `[A-Za-z0-9._~-]` |
| `SERVE_PORT` | `5174` | 查看器 TCP 端口或 tcp://host:port |
| `EXAMPLE_PORT` | `8080` | 示例 TCP 端口或 tcp://host:port |
| `VIEWER_HOST_CONFIG` | `/etc/host.yaml` | 主机 YAML 路径 |
| `VIEWER_APP_DIR` | `/app` | 本地测试使用的资产根目录 |
| `VIEWER_EXAMPLE` | `0` | `example` 阶段设置 `VIEWER_EXAMPLE=1`，使用 `EXAMPLE_PORT` 代替 `SERVE_PORT` |
| `HOME` | `/home/user` | 容器用户主目录 |
| `NO_UPDATE_CHECK` | `1` | 禁用静态服务器更新检查 |
| `PLAYWRIGHT_BROWSERS_PATH` | `/opt/playwright` | 测试镜像中的 Chromium 路径 |

如果 `MJ_WS_HOST` 或 `MJ_WS_PORT` 未设置或为空，查看器会使用该项的默认值（主机为 `127.0.0.1`，端口为 `9010`）。

可挂载主机 YAML，通过 `network.public_ip` 覆盖流主机。请通过环境变量设置端口。 [host.yaml.example](../config/host.yaml.example)

## 多实例

每个查看器使用独立的项目和工作目录。在各自的 `setup.local.toml` 设置 `[project].name`，并在环境中设置不同的流端口和查看器端口。需要时可将各自的 URL 嵌入不同的 iframe。

## 兼容性

| 组件 | 要求 |
| --- | --- |
| 协议 | mjviz.v1 |
| MuJoCo 引擎和 WASM | 3.12.0 |
| 浏览器 | WebGL2，已在 Chromium 验证 |
| 容器架构 | 在 Linux AMD64 和 ARM64 上验证本地运行镜像构建。GHCR 镜像发布 AMD64 版本。 |

## 已知限制

协议和 WASM 版本固定。会跳过不支持的 MJCF 几何类型。能获取网页程序包的用户可以读取验证密钥。浏览器需要连接查看器和模拟器。

每次建立连接后，查看器收到第一条有效姿态才开始计时。重新加载模型时，仍从上一次收到有效姿态的时间算起。连续 5 秒没有姿态更新时，查看器会显示 `stalled`。更新频率低于 0.2 Hz 的来源会在两次更新之间触发此警告。这是为了与 `gazebo_web_viewer` 和 `omniverse_web_viewer` 保持一致而有意接受的取舍。收到有效姿态后，警告就会消失。

## 故障排查

连接被拒绝或超时时，确认模拟器运行正常、`/healthz` 可访问，且浏览器可访问指定主机和端口。远程浏览器请在挂载配置中指定 `network.public_ip`。启动退出码为 1 表示环境设置或 YAML 无效。查看容器日志并用 F12 打开开发者控制台。

在 F12 控制台中按 `[mjviz]` 筛选，可查看 WebSocket 连接目标、hello 消息、模型加载、更新停滞、流结束、断开连接及重连尝试。错误和身份验证被拒绝时的消息与画面上的提示一致。查看器不会记录密钥。

## 示例

`example` 阶段提供由查看器源码构建的静态页面。 [README](../examples/embedded-site-demo/README.zh-CN.md)

## 冒烟测试

```bash
npm ci
npm test
bash script/ci/runtime_boot_smoke.sh
docker build --target e2e-test .
```

## CI 与发布

Chromium 验证真实模拟器流的运动画面。主分支上的版本标签发布 GitHub Release 和对应的 GHCR 镜像。若需重新推送镜像，请手动运行工作流并选择已有 Release 的标签。

在本地录制真实模拟画面以及流停滞、恢复状态，并在 PR 中内嵌 MP4。请参考录制清单。 [TEST.md](test/TEST.md#pr-checklist)

## 开发和测试

使用 Node.js 24，运行 `npm ci` 和 `npm run dev`。仅开发模式读取 `?host=`、`?port=` 和 `?authKey=`。构建后的版本会忽略这些参数，使用启动时的配置。两种模式均不读取 `?server=`。模拟器使用共享资产转换层准备的资源。

[TEST.md](test/TEST.md) · [CHANGELOG](changelog/CHANGELOG.md) · [ORG_SETUP](ORG_SETUP.md)
