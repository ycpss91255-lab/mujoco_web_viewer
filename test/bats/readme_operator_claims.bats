#!/usr/bin/env bats

@test "operator README sections match across four languages and document image settings" {
  sections=(
    'How it works|Prerequisites|Quick start|Released image|Configuration|Multi-instance|Compatibility|Known limitations|Troubleshooting|Examples|Smoke Tests|CI and releases|Development and tests'
    '運作方式|先決條件|快速開始|已發布映像|設定|多執行個體|相容性|已知限制|疑難排解|範例|冒煙測試|CI 與發布|開發與測試'
    '工作原理|前置条件|快速开始|已发布镜像|配置|多实例|兼容性|已知限制|故障排查|示例|冒烟测试|CI 与发布|开发和测试'
    '仕組み|前提条件|クイックスタート|公開イメージ|設定|複数インスタンス|互換性|既知の制約|トラブルシューティング|サンプル|スモークテスト|CI とリリース|開発とテスト'
  )
  files=(README.md doc/README.zh-TW.md doc/README.zh-CN.md doc/README.ja.md)
  for i in "${!files[@]}"; do
    diff <(tr '|' '\n' <<< "${sections[i]}") <(sed -n 's/^## //p' "${files[i]}")
    grep -Eq '^\[English\]\((\.\./)?README\.md\)' "${files[i]}"
    awk '/^\[English\]/{intro=1; next} /^## /{exit !found} intro && NF{found=1}' "${files[i]}"
    check_image_settings "${files[i]}"
  done
}

image_settings() {
  python3 - <<'PYTHON'
import re
import shlex
from pathlib import Path

dockerfile = Path("Dockerfile").read_text().replace("\\\n", " ")
names = set()
for declaration in re.findall(r"(?im)^\s*ENV[ \t]+(.+)$", dockerfile):
    fields = shlex.split(declaration)
    if "=" in fields[0]:
        names.update(field.split("=", 1)[0] for field in fields)
    else:
        names.add(fields[0])

entrypoint = Path("script/entrypoint.sh").read_text()
entrypoint = "\n".join(line for line in entrypoint.splitlines() if not line.lstrip().startswith("#"))
names.update(re.findall(r"\$\{([A-Z][A-Z0-9_]*)(?=[:?+=-]|})", entrypoint))
names.update(re.findall(r"\$([A-Z][A-Z0-9_]*)\b", entrypoint))
print(*sorted(names), sep="\n")
PYTHON
}

check_image_settings() {
  local readme="$1" name names
  names="$(image_settings)" || return
  while IFS= read -r name; do
    grep -Fq "| \`$name\` |" "$readme" || { echo "$readme is missing $name"; return 1; }
  done <<< "$names"
}

@test "an undocumented setting added to either image config source fails the README check" {
  cp Dockerfile README.md "$BATS_TEST_TMPDIR"
  mkdir "$BATS_TEST_TMPDIR/script"
  cp script/entrypoint.sh "$BATS_TEST_TMPDIR/script/"
  cd "$BATS_TEST_TMPDIR"

  printf '\nENV FIXTURE_DOCKER=1\n' >> Dockerfile
  run check_image_settings README.md
  [ "$status" -eq 1 ]
  [[ "$output" == *FIXTURE_DOCKER* ]]
  printf '\n| `FIXTURE_DOCKER` | Fixture |\n' >> README.md
  check_image_settings README.md

  printf '\nlocal fixture="${FIXTURE_ENTRYPOINT:-fixture}"\n' >> script/entrypoint.sh
  run check_image_settings README.md
  [ "$status" -eq 1 ]
  [[ "$output" == *FIXTURE_ENTRYPOINT* ]]
}
