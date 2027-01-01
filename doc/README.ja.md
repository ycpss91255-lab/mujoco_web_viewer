# MuJoCo Web ビューアー

[English](../README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

実行中の MuJoCo シミュレーションをブラウザーで表示します。

## 仕組み

静的な Web サイドカーが `mjviz.v1` で MuJoCo シミュレーターに接続します。ブラウザーは MuJoCo 3.12.0 WASM に同じ MJCF とアセットを読み込み、受信した関節と mocap の状態を `mj_kinematics` で反映し、Three.js でジオメトリを描画します。物理演算はシミュレーターが担当し、ビューアーのコンテナーに GPU は不要です。

`runtime` と `example` は既存のファイルをそのまま配信します。`/some/deep/path` のような深いパスや未知のパスには、HTTP 200 で `index.html` を返します。`/assets/missing.js` のような存在しないアセットにも同じページを `Content-Type: text/html` で返すため、ブラウザーは JavaScript モジュールとしての読み込みを拒否します。配信するファイルとフォールバックページには `Cache-Control: no-store` が付きます。`.html` で終わるパスは末尾の `.html` を除いたパスにリダイレクトされます。この HTTP 301 応答には `Cache-Control` ヘッダーが付きません。

## 前提条件

- WebGL2 に対応したブラウザー。ビューアーは Chromium で動作確認済みです。
- ブラウザーから到達できるアドレスで `mjviz.v1` を配信する [MuJoCo ストリーム](https://github.com/ycpss91255-lab/mujoco)。
- 以下のコンテナーコマンドには、ホストネットワークを利用できる Docker が必要です。クイックスタートの手順でソースからビルドして実行する場合は、`just` と Docker Compose v2 もインストールしてください。

## クイックスタート

先に配信を開始し、ビューアーをビルドして実行します。http://localhost:5174 を開きます。ドラッグで視点を回転し、スクロールで拡大・縮小します。これらの操作はブラウザー内で処理され、左上のステータスカードの上でも使えます。描画が始まると接続の表示が消え、更新が止まると再表示されます。

```bash
just docker build
just docker run -t runtime -d
```

## 公開イメージ

初回リリースの公開後、固定バージョンを取得して実行できます。シミュレーターを stream でバックグラウンド起動すると、ホストネットワークでプロジェクト別のビューアーが起動し、停止時に削除されます。`MJ_VIEWER_IMAGE` でイメージを変更し、`MJ_SKIP_STREAM_POST_RUN=1` で起動を省略し、`POST_RUN_DRYRUN=1` で起動コマンドを確認できます。配信ホスト、ポート、認証キーはフックが渡し、既存の `config/host.yaml` を読み取り専用でマウントします。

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
| `MJ_WS_HOST` | `127.0.0.1` | シミュレーターのホスト |
| `MJ_WS_PORT` | `9010` | HTTP と WebSocket のポート |
| `MJ_WS_AUTH_KEY` | `—` | WebSocket キーは 0～256 文字。使用できる文字は `[A-Za-z0-9._~-]` |
| `SERVE_PORT` | `5174` | ビューアーの TCP ポートまたは tcp://host:port |
| `EXAMPLE_PORT` | `8080` | サンプルの TCP ポートまたは tcp://host:port |
| `VIEWER_HOST_CONFIG` | `/etc/host.yaml` | ホスト YAML のパス |
| `VIEWER_APP_DIR` | `/app` | ローカルテスト用アセットのルート |
| `VIEWER_EXAMPLE` | `0` | `example` ステージでは `VIEWER_EXAMPLE=1` を設定し、`SERVE_PORT` の代わりに `EXAMPLE_PORT` を使用 |
| `HOME` | `/home/user` | コンテナーユーザーのホーム |
| `NO_UPDATE_CHECK` | `1` | 静的サーバーの更新確認を無効化 |
| `PLAYWRIGHT_BROWSERS_PATH` | `/opt/playwright` | テストイメージ内の Chromium の場所 |

`MJ_WS_HOST` または `MJ_WS_PORT` が未設定または空文字列の場合、その項目には既定値（ホストは `127.0.0.1`、ポートは `9010`）が適用されます。

マウントしたホスト YAML の `network.public_ip` で配信ホストを上書きできます。ポートは環境変数で指定します。 [host.yaml.example](../config/host.yaml.example)

## 複数インスタンス

ビューアーごとにプロジェクトと作業ディレクトリを分け、各 `setup.local.toml` に `[project].name` を設定します。環境変数で配信ポートとビューアーポートを分けます。必要に応じて各 URL を個別の iframe に埋め込めます。

## 互換性

| 構成要素 | 要件 |
| --- | --- |
| プロトコル | mjviz.v1 |
| MuJoCo エンジンと WASM | 3.12.0 |
| ブラウザー | WebGL2、Chromium で検証済み |
| コンテナーのアーキテクチャー | ローカルのランタイムビルドは Linux AMD64 と ARM64 で検証します。GHCR イメージは AMD64 向けに公開します。 |

## 既知の制約

プロトコルと WASM のバージョンは固定です。未対応の MJCF ジオメトリは省略されます。配信バンドルを取得できるユーザーは認証キーを読み取れます。ブラウザーからビューアーとシミュレーターにアクセスできる必要があります。

接続ごとに最初の有効な姿勢を受信すると計測を始めます。モデルを再読み込みしても、最後に姿勢を受信した時点からの計測は続きます。姿勢の更新が 5 秒間途絶えると、ビューアは `stalled` を表示します。更新頻度が 0.2 Hz 未満の場合、次の更新までこの警告が出ます。これは `gazebo_web_viewer` と `omniverse_web_viewer` に動作を合わせるための意図的な選択です。有効な姿勢を受信すると警告は消えます。

## トラブルシューティング

接続拒否やタイムアウトの場合は、シミュレーターの稼働と `/healthz`、ブラウザーからのホストとポートへの到達性を確認します。リモートのブラウザーにはマウントした YAML で `network.public_ip` を指定します。起動時の終了コード 1 は環境変数や YAML の不備を示します。コンテナーログと F12 の開発者コンソールを確認します。

F12 のコンソールで `[mjviz]` を絞り込むと、WebSocket の接続先、hello の受信、モデルの読み込み、更新の停止、配信終了、切断、再接続の試行を確認できます。エラーや認証拒否のメッセージは画面上の表示と同じです。認証キーは記録されません。

## サンプル

`example` ステージでは、ビューアーのソースからビルドした静的ページを配信します。 [README](../examples/embedded-site-demo/README.ja.md)

## スモークテスト

```bash
npm ci
npm test
bash script/ci/runtime_boot_smoke.sh
docker build --target e2e-test .
```

## CI とリリース

Chromium で実際の配信映像の動きを確認します。main 上のバージョンタグで GitHub Release と対応する GHCR イメージが公開されます。イメージの再公開には、既存のリリースタグを選んでワークフローを手動実行します。

実際のシミュレーター映像と停止・再開時の表示をローカルで録画し、MP4 を PR に埋め込みます。録画のチェックリストを参照してください。 [TEST.md](test/TEST.md#pr-checklist)

## 開発とテスト

Node.js 24 で `npm ci` と `npm run dev` を実行します。開発モードのみ `?host=`、`?port=`、`?authKey=` を読み取ります。ビルド版はこれらを無視し、起動時の設定を使います。どちらのモードでも `?server=` は読み取りません。シミュレーターは共通の変換レイヤーが用意したアセットを使います。

[TEST.md](test/TEST.md) · [CHANGELOG](changelog/CHANGELOG.md) · [ORG_SETUP](ORG_SETUP.md)
