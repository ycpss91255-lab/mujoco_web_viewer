# MuJoCo 網頁檢視器

[English](../README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

在瀏覽器中觀看執行中的 MuJoCo 模擬。

## 運作方式

這個靜態網頁服務透過 `mjviz.v1` 連接 MuJoCo 模擬器。瀏覽器使用 MuJoCo 3.12.0 WASM 載入同一份 MJCF 與資產，以 `mj_kinematics` 套用串流中的關節與 mocap 狀態，再由 Three.js 繪製幾何物件。物理模擬由模擬器執行，檢視器容器不需要 GPU。

`runtime` 和 `example` 都會直接提供現有檔案。對於 `/some/deep/path` 這類多層路徑或未知路徑，伺服器會以 HTTP 200 回傳 `index.html`。若資源不存在（例如 `/assets/missing.js`），伺服器也會回傳同一頁面，並標示 `Content-Type: text/html`，因此瀏覽器會拒絕將它載入為 JavaScript 模組。伺服器回傳檔案或備援頁面時會附上 `Cache-Control: no-store`。以 `.html` 結尾的路徑會重新導向至移除該副檔名的路徑，此 HTTP 301 回應不包含 `Cache-Control` 標頭。

## 先決條件

- 支援 WebGL2 的瀏覽器。檢視器已在 Chromium 上測試。
- 正在執行的 [MuJoCo 串流](https://github.com/ycpss91255-lab/mujoco)，並在瀏覽器可連線的位址提供 `mjviz.v1`。
- 下方的容器指令需要支援主機網路模式的 Docker。若要從原始碼依「快速開始」的指令建置與執行，請安裝 `just` 和 Docker Compose v2。

## 快速開始

先啟動模擬器串流，再建置及啟動檢視器。開啟 http://localhost:5174。拖曳可旋轉視角，捲動可縮放。瀏覽器會在本機處理這些操作，游標停在左上角的狀態卡片上時也能操作。開始繪製後狀態提示會隱藏，串流停滯時會重新出現。

```bash
just docker build
just docker run -t runtime -d
```

## 已發布映像

維護者發布首版後即可拉取並執行固定版本的映像。模擬器以背景模式啟動 stream 時，會透過主機網路啟動各專案的檢視器，並在停止時移除。使用 `MJ_VIEWER_IMAGE` 覆寫映像、`MJ_SKIP_STREAM_POST_RUN=1` 略過啟動，或用 `POST_RUN_DRYRUN=1` 顯示啟動指令。掛鉤會轉送串流主機、連接埠與驗證金鑰，並以唯讀方式掛載現有的 `config/host.yaml`。

| Git tag | GHCR image |
| --- | --- |
| `v0.1.0` | `ghcr.io/ycpss91255-lab/mujoco_web_viewer:0.1.0` |

```bash
docker pull ghcr.io/ycpss91255-lab/mujoco_web_viewer:0.1.0
docker run --rm -d --network host -e MJ_WS_HOST=192.0.2.10 ghcr.io/ycpss91255-lab/mujoco_web_viewer:0.1.0
```

## 設定

| Variable | Default | Description |
| --- | --- | --- |
| `MJ_WS_HOST` | `127.0.0.1` | 模擬器主機 |
| `MJ_WS_PORT` | `9010` | 模擬器的 HTTP 與 WebSocket 連接埠 |
| `MJ_WS_AUTH_KEY` | `—` | WebSocket 金鑰，長度為 0–256 個字元，限用 `[A-Za-z0-9._~-]` |
| `SERVE_PORT` | `5174` | 檢視器 TCP 連接埠或 tcp://host:port |
| `EXAMPLE_PORT` | `8080` | 範例 TCP 連接埠或 tcp://host:port |
| `VIEWER_HOST_CONFIG` | `/etc/host.yaml` | 主機 YAML 路徑 |
| `VIEWER_APP_DIR` | `/app` | 本機測試使用的資產根目錄 |
| `VIEWER_EXAMPLE` | `0` | `example` 階段設定 `VIEWER_EXAMPLE=1`，改用 `EXAMPLE_PORT` 取代 `SERVE_PORT` |
| `HOME` | `/home/user` | 容器使用者家目錄 |
| `NO_UPDATE_CHECK` | `1` | 關閉靜態伺服器的更新檢查 |
| `PLAYWRIGHT_BROWSERS_PATH` | `/opt/playwright` | 測試映像中的 Chromium 路徑 |

若 `MJ_WS_HOST` 或 `MJ_WS_PORT` 未設定或為空字串，檢視器會使用該項的預設值（主機為 `127.0.0.1`，連接埠為 `9010`）。

可掛載主機 YAML，透過 `network.public_ip` 覆寫串流主機。請用環境變數設定連接埠。 [host.yaml.example](../config/host.yaml.example)

## 多執行個體

每個檢視器使用獨立的專案和工作目錄。在各自的 `setup.local.toml` 設定 `[project].name`，並在環境中設定不同的串流和檢視器連接埠。視需要將各檢視器 URL 嵌入不同的 iframe。

## 相容性

| 元件 | 需求 |
| --- | --- |
| 通訊協定 | mjviz.v1 |
| MuJoCo 引擎與 WASM | 3.12.0 |
| 瀏覽器 | WebGL2，已在 Chromium 驗證 |
| 容器架構 | 在 Linux AMD64 與 ARM64 上驗證本機執行映像建置。GHCR 映像發布 AMD64 版本。 |

## 已知限制

通訊協定與 WASM 版本固定。略過不支援的 MJCF 幾何類型。可下載網頁程式碼的人都能讀取驗證金鑰。瀏覽器需要能連線至檢視器和模擬器。

每次建立連線後，檢視器收到第一筆有效姿態才開始計時。重新載入模型時，仍從上一次收到有效姿態的時間算起。連續 5 秒沒有姿態更新時，檢視器會顯示 `stalled`。更新頻率低於 0.2 Hz 的來源會在兩次更新之間觸發此警告。這是為了與 `gazebo_web_viewer` 和 `omniverse_web_viewer` 保持一致而刻意接受的取捨。收到有效姿態後，警告就會消失。

## 疑難排解

若連線遭拒或逾時，確認模擬器正在執行、`/healthz` 可用，而且瀏覽器能連到指定的主機及連接埠。遠端瀏覽器請在掛載的設定中指定 `network.public_ip`。啟動時結束碼為 1 表示環境設定或 YAML 無效。查閱容器日誌，並用 F12 開啟開發者主控台。

在 F12 主控台以 `[mjviz]` 篩選，可查看 WebSocket 連線目標、hello 訊息、模型載入、更新停滯、串流結束、斷線及重新連線的嘗試。發生錯誤或驗證遭拒時，訊息與畫面上的提示一致。檢視器不會記錄金鑰。

## 範例

`example` 階段提供由檢視器原始碼建置的靜態頁面。 [README](../examples/embedded-site-demo/README.zh-TW.md)

## 冒煙測試

```bash
npm ci
npm test
bash script/ci/runtime_boot_smoke.sh
docker build --target e2e-test .
```

## CI 與發布

Chromium 驗證真實模擬串流的運動畫面。主分支上的版本標籤發布 GitHub Release 和對應的 GHCR 映像。重新發布映像時，請在手動執行工作流程時選取已有 Release 的標籤。

在本機錄製實際模擬及串流停滯、恢復畫面，並在 PR 內嵌 MP4。請依錄製清單操作。 [TEST.md](test/TEST.md#pr-checklist)

## 開發與測試

使用 Node.js 24，執行 `npm ci` 和 `npm run dev`。只有開發模式會讀取 `?host=`、`?port=` 和 `?authKey=`。建置後的版本會忽略這些參數，使用啟動時的設定。兩種模式都不讀取 `?server=`。模擬器使用共用資產轉換層所準備的資料。

[TEST.md](test/TEST.md) · [CHANGELOG](changelog/CHANGELOG.md) · [ORG_SETUP](ORG_SETUP.md)
