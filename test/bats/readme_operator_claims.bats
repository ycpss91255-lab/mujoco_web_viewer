#!/usr/bin/env bats

@test "operator README sections match across four languages and document image settings" {
  sections=(
    'How it works|Quick start|Released image|Configuration|Multi-instance|Compatibility|Known limitations|Troubleshooting|Examples|Smoke Tests|CI and releases|Development and tests'
    '運作方式|快速開始|已發布映像|設定|多執行個體|相容性|已知限制|疑難排解|範例|冒煙測試|CI 與發布|開發與測試'
    '工作原理|快速开始|已发布镜像|配置|多实例|兼容性|已知限制|故障排查|示例|冒烟测试|CI 与发布|开发和测试'
    '仕組み|クイックスタート|公開イメージ|設定|複数インスタンス|互換性|既知の制約|トラブルシューティング|サンプル|スモークテスト|CI とリリース|開発とテスト'
  )
  files=(README.md doc/README.zh-TW.md doc/README.zh-CN.md doc/README.ja.md)
  for i in "${!files[@]}"; do
    diff <(tr '|' '\n' <<< "${sections[i]}") <(sed -n 's/^## //p' "${files[i]}")
    for name in MJ_WS_HOST MJ_WS_PORT MJ_WS_AUTH_KEY SERVE_PORT EXAMPLE_PORT VIEWER_APP_DIR VIEWER_HOST_CONFIG VIEWER_EXAMPLE HOME NO_UPDATE_CHECK PLAYWRIGHT_BROWSERS_PATH; do
      grep -Fq "| \`$name\` |" "${files[i]}"
    done
  done
}
