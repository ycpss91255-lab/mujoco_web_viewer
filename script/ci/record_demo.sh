#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

: "${MJ_REAL_ORIGIN:?Set MJ_REAL_ORIGIN to the real simulator HTTP origin}"

out="${VIEWER_DEMO_OUTPUT_DIR:-$PWD/.demo-artifacts}"
mkdir -p -- "$out"
out="$(realpath -- "$out")"
capture="$(mktemp -d "$out/.capture.XXXXXX")"
trap 'rm -rf -- "$capture"' EXIT
rm -f -- "$out/demo.mp4" "$out/demo.gif" "$out/source.framemd5" "$out/canvas.csv"
RECORD_DEMO=1 VIEWER_CAPTURE_DIR="$capture" xvfb-run -a -s "-screen 0 640x360x24" bash script/ci/e2e.sh

media() {
  local tool="$1"
  shift
  if command -v "$tool" >/dev/null; then
    "$tool" "$@"
  else
    docker run --rm --label "owner=${VIEWER_E2E_OWNER:-mujoco_web_viewer}" --mount "type=bind,source=$capture,target=/media" --workdir /media \
      --entrypoint "$tool" \
      jrottenberg/ffmpeg:7.1-ubuntu@sha256:292a972c60356abd651d9a4f9c808c13e7473f65ad400b7eb99215f4e571931d "$@"
  fi
}

(
  cd "$capture"
  media ffmpeg -v error -i demo.ivf -fps_mode passthrough -enc_time_base demux -f framemd5 source.framemd5
  frames="$(awk '!/^#/ {count++} END {print count+0}' source.framemd5)"
  duration="$(media ffprobe -v error -show_entries packet=pts_time -of csv=p=0 demo.ivf |
    awk 'NR == 1 {first = $1} {last = $1} END {printf "%.6f", last - first}')"
  if ! awk -v frames="$frames" -v duration="$duration" 'BEGIN {
    exit !(duration >= 9.8 && duration <= 10.2 && frames / duration >= 59 && frames / duration <= 61)
  }'; then
    echo "Expected a real-time 60 fps source, got $frames frames in $duration seconds" >&2
    exit 1
  fi
  unique="$(awk '!/^#/ {print $NF}' source.framemd5 | sort -u | wc -l)"
  printf 'Browser VP8: %s frames, %s unique decoded hashes, %s seconds\n' "$frames" "$unique" "$duration"

  awk -F, '
    NR == 1 { if ($0 != "ms,hash") exit 1; next }
    NF != 2 || $1 !~ /^[0-9]+\.[0-9]+$/ || ($2 !~ /^[0-9a-f]+$/ || length($2) != 8) || $1 < 0 || $1 >= 10000 ||
      (NR > 2 && $1 <= previous) { invalid = 1; exit 1 }
    {
      previous = $1
      second = int($1 / 1000)
      samples[second]++
      if (!seen[second, $2]++) unique[second]++
      if (!totalSeen[$2]++) totalUnique++
    }
    END {
      if (invalid) exit 1
      for (second = 0; second < 10; second++) {
        printf "Canvas second %d: %d rAF samples, %d unique hashes\n", second + 1, samples[second], unique[second]
        if (unique[second] < 55) failed = 1
      }
      printf "Canvas total: %d rAF samples, %d unique hashes, %.2f unique hashes/s\n", NR - 1, totalUnique, totalUnique / 10
      exit failed
    }
  ' canvas.csv || { echo 'Expected at least 55 unique canvas hashes in each motion second' >&2; exit 1; }

  media ffmpeg -hide_banner -loglevel error -i demo.ivf -an \
    -vf 'scale=640:-2,fps=60' -threads 4 -c:v libx264 -crf 24 -pix_fmt yuv420p \
    -movflags +faststart demo.mp4
  media ffprobe -v error -select_streams v:0 -show_entries stream=avg_frame_rate,nb_frames \
    -of default=nw=1 demo.mp4
  retained="$(media ffmpeg -v error -i demo.mp4 -vf 'mpdecimate=hi=0:lo=0:frac=0' \
    -fps_mode passthrough -f framemd5 - | awk '!/^#/ {count++} END {print count+0}')"
  printf 'MP4 frames retained by strict mpdecimate: %s\n' "$retained"
  media ffmpeg -hide_banner -loglevel error -i demo.mp4 \
    -filter_complex_threads 1 \
    -filter_complex 'fps=10,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer' \
    -loop 0 demo.gif

  for spec in 'demo.mp4 9500000' 'demo.gif 5000000'; do
    read -r file limit <<< "$spec"
    size="$(wc -c < "$file")"
    duration="$(media ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$file")"
    distinct="$(media ffmpeg -v error -i "$file" -f framemd5 - | awk '!/^#/ {print $NF}' | sort -u | wc -l)"
    [[ "$size" -gt 0 && "$size" -le "$limit" && "$distinct" -gt 1 ]] ||
      { echo "Invalid $file ($size bytes, $distinct distinct frames)" >&2; exit 1; }
    awk -v duration="$duration" 'BEGIN {exit !(duration >= 9 && duration <= 11)}'
    printf '%s: %s bytes, %s seconds, %s distinct frames\n' "$file" "$size" "$duration" "$distinct"
  done
)
mv -- "$capture/demo.mp4" "$capture/demo.gif" "$capture/source.framemd5" "$capture/canvas.csv" "$out/"
