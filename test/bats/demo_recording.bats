#!/usr/bin/env bats

@test "a failed capture clears stale artifacts and removes temporary capture files" {
  output_dir="$BATS_TEST_TMPDIR/demo"
  mkdir "$output_dir"
  touch "$output_dir/demo.mp4" "$output_dir/demo.gif" "$output_dir/source.framemd5" "$output_dir/canvas.csv"
  cat > "$BATS_TEST_TMPDIR/xvfb-run" <<'STUB'
#!/usr/bin/env bash
printf '%s\n' "$VIEWER_CAPTURE_DIR"
touch "$VIEWER_CAPTURE_DIR/partial"
exit 42
STUB
  chmod +x "$BATS_TEST_TMPDIR/xvfb-run"
  run env PATH="$BATS_TEST_TMPDIR:$PATH" MJ_REAL_ORIGIN=http://127.0.0.1:1 \
    VIEWER_DEMO_OUTPUT_DIR="$output_dir" bash script/ci/record_demo.sh

  [ "$status" -eq 42 ]
  [[ "$output" == "$output_dir"/.capture.* ]]
  [ -z "$(find "$output_dir" -mindepth 1 -print)" ]
}

@test "a verified recording publishes the video and its matching canvas hashes" {
  output_dir="$BATS_TEST_TMPDIR/demo"
  cat > "$BATS_TEST_TMPDIR/xvfb-run" <<'STUB'
#!/usr/bin/env bash
touch "$VIEWER_CAPTURE_DIR/demo.ivf"
awk 'BEGIN {
  print "ms,hash"
  for (i = 0; i < 600; i++) printf "%.6f,%08x\n", i * 1000 / 60, i
}' > "$VIEWER_CAPTURE_DIR/canvas.csv"
STUB
  cat > "$BATS_TEST_TMPDIR/ffmpeg" <<'STUB'
#!/usr/bin/env bash
case "${!#}" in
  source.framemd5)
    awk 'BEGIN {for (i = 0; i < 600; i++) print i, i}' > source.framemd5
    ;;
  demo.mp4|demo.gif) printf 'recorded\n' > "${!#}" ;;
  -) printf '0 first\n1 second\n' ;;
  *) exit 2 ;;
esac
STUB
  cat > "$BATS_TEST_TMPDIR/ffprobe" <<'STUB'
#!/usr/bin/env bash
case "$*" in
  *packet=pts_time*) printf '0.000000\n9.983333\n' ;;
  *stream=avg_frame_rate*) printf 'avg_frame_rate=60/1\nnb_frames=600\n' ;;
  *format=duration*) printf '10.000000\n' ;;
  *) exit 2 ;;
esac
STUB
  chmod +x "$BATS_TEST_TMPDIR/"{xvfb-run,ffmpeg,ffprobe}
  run env PATH="$BATS_TEST_TMPDIR:$PATH" MJ_REAL_ORIGIN=http://127.0.0.1:1 \
    VIEWER_DEMO_OUTPUT_DIR="$output_dir" bash script/ci/record_demo.sh

  [ "$status" -eq 0 ]
  [ -s "$output_dir/demo.mp4" ]
  [ -s "$output_dir/demo.gif" ]
  [ -s "$output_dir/source.framemd5" ]
  [ "$(wc -l < "$output_dir/canvas.csv")" -eq 601 ]
  [ -z "$(find "$output_dir" -mindepth 1 -type d -print)" ]
}
