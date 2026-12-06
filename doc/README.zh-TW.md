# MuJoCo 網頁檢視器

[English](../README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

## 運作方式

這個靜態網頁服務透過 `mjviz.v1` 連接 MuJoCo 模擬器。瀏覽器使用 MuJoCo 3.12.0 WASM 載入同一份 MJCF 與資產，以 `mj_kinematics` 套用串流中的關節與 mocap 狀態，再由 Three.js 繪製幾何物件。物理模擬由模擬器執行，檢視器容器不需要 GPU。

## 快速開始

啟動模擬器的 `stream` 服務後，在同一網路執行以下指令。

```bash
docker build --target runtime -t mujoco-web-viewer .
docker run --rm --network host -e MJ_WS_HOST=127.0.0.1 -e MJ_WS_PORT=9010 mujoco-web-viewer
```

開啟 `http://localhost:5173`。瀏覽器必須能連至模擬器位址。拖曳可轉動視角，捲動可縮放。畫面會顯示連線狀態與丟棄的異常影格數。

## 設定

| 變數 | 預設值 | 用途 |
| --- | --- | --- |
| `MJ_WS_HOST` | `127.0.0.1` | 模擬器的 IPv4 或 DNS 名稱 |
| `MJ_WS_PORT` | `9010` | HTTP 與 WebSocket 共用連接埠 |
| `MJ_WS_AUTH_KEY` | 空白 | WebSocket 驗證金鑰 |
| `SERVE_PORT` | `5173` | 靜態網頁服務連接埠 |

`/etc/host.yaml` 的 `network.public_ip` 可覆寫主機位址。正式版會在啟動時注入設定，並忽略網址查詢參數。能讀取網頁程式的使用者也能讀取金鑰，使用金鑰時請限制靜態服務的存取範圍。

## 多個執行個體

分別設定各檢視器的 `SERVE_PORT`。瀏覽器會直接連到各檢視器啟動時指定的模擬器位址。

## 相容性

串流協定為 `mjviz.v1`，MuJoCo 版本為 3.12.0，瀏覽器需要 WebGL 2。

## CI 與發行

CI 檢查提交署名、Docker 建置，以及 Chromium 連接測試串流的結果。發行標籤會將執行映像發佈至 GHCR。

### PR 檢查清單

- [ ] 啟動真實模擬器串流，在本機執行 `MJ_REAL_ORIGIN="http://127.0.0.1:$MJ_WS_PORT" bash script/ci/record_demo.sh`。
- [ ] 使用 `gh pr create --attach` 或 `gh pr edit --attach` 附上 `.demo-artifacts/demo.mp4`，並在 PR 說明模擬器與模型。

## 開發與測試

使用 Node.js 24，執行 `npm ci`、`npm run dev` 與 `npm test`。開發模式支援 `host`、`port`、`authKey` 查詢參數。Chromium、容器測試及示範影片請見 [TEST.md](test/TEST.md)。

模擬器使用統一資產轉換流程產出的 MJCF 與資產，檢視器從模擬器下載這些檔案。

[更新記錄](changelog/CHANGELOG.md) · [組織設定](ORG_SETUP.md)
