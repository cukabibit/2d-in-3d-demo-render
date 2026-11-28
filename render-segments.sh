#!/usr/bin/env bash
# Render the 2D-in-3D demo video (DemoShort, 2121 frames, 70.7s) IN SEGMENTS.
# Full renders died 4x in a row (silent, no error, no output file), so the video is
# split into 10 segments of ~212 frames each. A death loses at most one segment.
# Segments render SEQUENTIALLY, concurrency 1 (see scripts/render-segment.mjs),
# each verified with ffprobe before moving on. When all 10 are done they are
# concatenated with ffmpeg (-c copy) into out/demo/Demo_Video_Final.mp4, then
# captions are rendered with `npm run render:captions`.
#
# Resume-safe: a segment file that already exists AND passes verification is skipped.
# A failed segment is retried up to 3 times (60s between retries); after 3 failures
# the runner STOPS and exits non-zero — it never loops forever.
#
# Usage (detached): setsid nohup ./render-segments.sh >> out/demo/render-segments.log 2>&1 < /dev/null &
# Log: out/demo/render-segments.log
set -u

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT" || exit 1
export CHROME="${CHROME:-$HOME/.cache/ms-playwright/chromium-1148/chrome-linux/chrome}"
SEGDIR="$ROOT/out/demo/segments"
FINAL="$ROOT/out/demo/Demo_Video_Final.mp4"
CAPTIONED="$ROOT/out/demo/Demo_Video_Final_With_Captions.mp4"
LOG="$ROOT/out/demo/render-segments.log"
mkdir -p "$SEGDIR"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }

# Segment plan: 9 x 212 frames + 1 x 213 frames = 2121 frames (0-based, inclusive).
STARTS=(0 212 424 636 848 1060 1272 1484 1696 1908)
ENDS=(211 423 635 847 1059 1271 1483 1695 1907 2120)
# Expected durations in seconds (frames / 30).
DURS=(7.0667 7.0667 7.0667 7.0667 7.0667 7.0667 7.0667 7.0667 7.0667 7.1000)

# --- preflight -------------------------------------------------------------
log "SEGMENTS RUNNER START — 10 segments, concurrency 1, sequential"
log "Chrome: $CHROME"
[ -x "$CHROME" ] || { log "FATAL: Chrome binary not found/executable: $CHROME"; exit 1; }
[ -d "$ROOT/node_modules" ] || { log "FATAL: node_modules missing"; exit 1; }
[ -f "$ROOT/public/demo_mix.wav" ] || { log "FATAL: public/demo_mix.wav missing"; exit 1; }
[ -f "$ROOT/scripts/render-segment.mjs" ] || { log "FATAL: scripts/render-segment.mjs missing"; exit 1; }
command -v ffprobe >/dev/null || { log "FATAL: ffprobe not found"; exit 1; }
command -v ffmpeg >/dev/null || { log "FATAL: ffmpeg not found"; exit 1; }

# --- verification ----------------------------------------------------------
# verify_video <file> <expected_duration_seconds> <tolerance_seconds>
# Checks: exists, h264, 1080x1920, 30fps, AAC audio present, duration within tolerance.
verify_video() {
  local file="$1" exp="$2" tol="${3:-0.2}"
  [ -f "$file" ] || { log "  verify FAIL: file missing: $file"; return 1; }
  local probe
  probe=$(ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate -show_entries format=duration -of default=noprint_wrappers=1 "$file" 2>&1) || { log "  verify FAIL: ffprobe error on $file"; return 1; }
  echo "$probe" | grep -q "codec_name=h264" || { log "  verify FAIL: no h264 video in $file"; return 1; }
  echo "$probe" | grep -q "width=1080" || { log "  verify FAIL: width != 1080 in $file"; return 1; }
  echo "$probe" | grep -q "height=1920" || { log "  verify FAIL: height != 1920 in $file"; return 1; }
  echo "$probe" | grep -q "r_frame_rate=30/1" || { log "  verify FAIL: fps != 30 in $file"; return 1; }
  echo "$probe" | grep -q "codec_name=aac" || { log "  verify FAIL: no AAC audio in $file"; return 1; }
  local dur
  dur=$(echo "$probe" | awk -F= '/^duration=/ {print $2; exit}')
  awk -v d="$dur" -v e="$exp" -v t="$tol" 'BEGIN { diff = d - e; if (diff < 0) diff = -diff; if (diff > t) exit 1; exit 0; }' || { log "  verify FAIL: duration $dur vs expected $exp (+/- $tol) in $file"; return 1; }
  log "  verify OK: $file (duration ${dur}s, expected ${exp}s)"
  return 0
}

# --- segments --------------------------------------------------------------
for i in "${!STARTS[@]}"; do
  n=$((i + 1))
  nn=$(printf "%02d" "$n")
  seg="$SEGDIR/seg_${nn}.mp4"
  # Temp render target must keep a .mp4 suffix: Remotion rejects output
  # filenames not ending in mp4/mkv/mov for h264+aac.
  tmpseg="${seg%.mp4}.tmp.mp4"
  s="${STARTS[$i]}"; e="${ENDS[$i]}"; exp="${DURS[$i]}"

  if verify_video "$seg" "$exp" 0.2; then
    log "SEGMENT $nn ($s-$e) already exists and verified — skipping"
    continue
  fi
  log "SEGMENT $nn ($s-$e): file missing or failed verification — (re)rendering"

  attempt=0
  ok=0
  while [ "$attempt" -lt 3 ]; do
    attempt=$((attempt + 1))
    log "SEGMENT $nn ($s-$e) attempt $attempt/3 started"
    t0=$(date +%s)
    # Render to a temp file first so a failed/killed attempt never leaves a
    # half-written file at the final segment path.
    if node scripts/render-segment.mjs "$s" "$e" "$tmpseg" >> "$LOG" 2>&1; then
      t1=$(date +%s)
      log "SEGMENT $nn attempt $attempt render finished in $((t1 - t0))s"
      mv -f "$tmpseg" "$seg"
      if verify_video "$seg" "$exp" 0.2; then
        ok=1
        break
      fi
      log "SEGMENT $nn attempt $attempt: verification failed after render"
    else
      rc=$?
      t1=$(date +%s)
      log "SEGMENT $nn attempt $attempt: render FAILED (exit $rc) after $((t1 - t0))s"
      rm -f "$tmpseg"
    fi
    if [ "$attempt" -lt 3 ]; then
      log "SEGMENT $nn: sleeping 60s before retry"
      sleep 60
    fi
  done

  if [ "$ok" -ne 1 ]; then
    log "SEGMENT $nn ($s-$e) FAILED after 3 attempts — STOPPING runner (segments $nn..10 not attempted)"
    log "SEGMENTS RUNNER STOPPED WITH FAILURE"
    exit 1
  fi
  log "SEGMENT $nn ($s-$e) DONE"
done

log "ALL 10 SEGMENTS DONE"

# --- concat ----------------------------------------------------------------
if verify_video "$FINAL" 70.7 0.5; then
  log "Final video already exists and verified — skipping concat"
else
  log "Concatenating 10 segments -> $FINAL"
  LIST="$SEGDIR/concat_list.txt"
  : > "$LIST"
  for i in $(seq 1 10); do
    nn=$(printf "%02d" "$i")
    echo "file '$SEGDIR/seg_${nn}.mp4'" >> "$LIST"
  done
  if ! ffmpeg -y -f concat -safe 0 -i "$LIST" -c copy "$FINAL" >> "$LOG" 2>&1; then
    log "FATAL: ffmpeg concat failed"
    exit 1
  fi
  if ! verify_video "$FINAL" 70.7 0.5; then
    log "FATAL: concatenated final video failed verification"
    exit 1
  fi
  # Strong check: exact frame count must be 2121.
  frames=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 "$FINAL")
  log "Final video frame count: $frames (expected 2121)"
  [ "$frames" = "2121" ] || { log "FATAL: frame count $frames != 2121"; exit 1; }
  log "FINAL VIDEO OK: $FINAL"
fi

# --- captions --------------------------------------------------------------
if verify_video "$CAPTIONED" 70.7 0.5; then
  log "Captioned video already exists and verified — skipping captions"
else
  attempt=0
  ok=0
  while [ "$attempt" -lt 2 ]; do
    attempt=$((attempt + 1))
    log "CAPTIONS attempt $attempt/2 started"
    if npm run render:captions >> "$LOG" 2>&1; then
      if verify_video "$CAPTIONED" 70.7 0.5; then
        ok=1
        break
      fi
      log "CAPTIONS attempt $attempt: render exited 0 but captioned file failed verification"
    else
      log "CAPTIONS attempt $attempt: render:captions FAILED (exit $?)"
    fi
    [ "$attempt" -lt 2 ] && sleep 60
  done
  if [ "$ok" -ne 1 ]; then
    log "CAPTIONS FAILED after 2 attempts — video itself is complete at $FINAL"
    log "SEGMENTS RUNNER FINISHED (video OK, captions FAILED)"
    exit 2
  fi
  log "CAPTIONED VIDEO OK: $CAPTIONED"
fi

log "SEGMENTS RUNNER FINISHED SUCCESSFULLY"
log "  Video:    $FINAL"
log "  Captioned: $CAPTIONED"
exit 0
