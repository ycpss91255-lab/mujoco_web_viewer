# MuJoCo Web ビューアー

[English](../README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md)

## 仕組み

静的な Web サイドカーが `mjviz.v1` で MuJoCo シミュレーターに接続します。ブラウザーは MuJoCo 3.12.0 WASM に同じ MJCF とアセットを読み込み、受信した関節と mocap の状態を `mj_kinematics` で反映し、Three.js でジオメトリを描画します。物理演算はシミュレーターが担当し、ビューアーのコンテナーに GPU は不要です。

## クイックスタート

シミュレーターの `stream` サービスを起動し、同じネットワークで次を実行します。

```bash
docker build --target runtime -t mujoco-web-viewer .
docker run --rm --network host -e MJ_WS_HOST=127.0.0.1 -e MJ_WS_PORT=9010 mujoco-web-viewer
```

`http://localhost:5173` を開きます。ブラウザーからシミュレーターのアドレスに接続できる必要があります。ドラッグで視点を回転し、スクロールで拡大・縮小できます。画面には接続状態と破棄した異常フレーム数が表示されます。

## 設定

| 変数 | 既定値 | 用途 |
| --- | --- | --- |
| `MJ_WS_HOST` | `127.0.0.1` | シミュレーターの IPv4 アドレスまたは DNS 名 |
| `MJ_WS_PORT` | `9010` | HTTP と WebSocket の共通ポート |
| `MJ_WS_AUTH_KEY` | 空 | WebSocket の認証キー |
| `SERVE_PORT` | `5173` | 静的ファイルサーバーのポート |

`/etc/host.yaml` の `network.public_ip` でホストを上書きできます。本番ビルドは起動時に設定を埋め込み、URL のクエリを無視します。バンドルを取得できる利用者は認証キーも読み取れるため、キーを使う場合は静的サーバーへのアクセスを制限してください。

## 複数インスタンス

ビューアーごとに異なる `SERVE_PORT` を指定します。ブラウザーは起動時に指定されたシミュレーターへ直接接続します。

## 互換性

プロトコルは `mjviz.v1`、MuJoCo は 3.12.0 です。ブラウザーには WebGL 2 が必要です。

## CI とリリース

CI はコミットの帰属、Docker ビルド、テストストリームに対する Chromium を検証します。リリースタグでランタイムイメージを GHCR に公開します。

### PR チェックリスト

- [ ] 実際のシミュレーターのストリームを起動し、ローカルで `MJ_REAL_ORIGIN="http://127.0.0.1:$MJ_WS_PORT" bash script/ci/record_demo.sh` を実行します。
- [ ] `gh pr create --attach` または `gh pr edit --attach` で `.demo-artifacts/demo.mp4` を添付し、PR にシミュレーターとモデルを記載します。

## 開発とテスト

Node.js 24 で `npm ci`、`npm run dev`、`npm test` を実行します。開発モードは `host`、`port`、`authKey` のクエリを受け付けます。Chromium、コンテナー、デモ動画の手順は [TEST.md](test/TEST.md) を参照してください。

シミュレーターは共通の変換工程で生成された MJCF とアセットを使用し、ビューアーはそれらをシミュレーターから取得します。

[変更履歴](changelog/CHANGELOG.md) · [組織設定](ORG_SETUP.md)
