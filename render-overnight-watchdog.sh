#!/bin/bash
# Watchdog: render full 2D-in-3D demo (video + captions) with automatic restart.
# Ordered by rahman 2026-11-26 ~14:00 WIB after the first detached render died silently.
# - Video: up to 3 attempts. Before each attempt, any existing partial
#   Demo_Video_Final.mp4 is copied aside so rendered output is never lost.
# - Captions: up to 2 attempts, only after the video verifies (~70.7s via ffprobe).
# - Everything is logged to out/demo/render-overnight.log.
set -u
cd /home/hatch/workspace/custom-skills/2d-in-3d-animation-agent
export CHROME=/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome
LOG=out/demo/render-overnight.log
[ -f "$LOG" ] && mv "$LOG" "out/demo/render-overnight-2026-11-26-1314.log"
echo "=== WATCHDOG START $(date '+%F %T') — auto-restart up to 3 video attempts ===" | tee "$LOG"

video_ok=0
attempt=1
while [ $attempt -le 3 ]; do
  echo "--- VIDEO attempt $attempt/3 started $(date '+%T') ---" | tee -a "$LOG"
  if [ -f out/demo/Demo_Video_Final.mp4 ]; then
    stamp=$(date +%H%M%S)
    cp out/demo/Demo_Video_Final.mp4 "out/demo/Demo_Video_Final.partial-attempt${attempt}-${stamp}.mp4"
    echo "Preserved previous partial video as Demo_Video_Final.partial-attempt${attempt}-${stamp}.mp4" | tee -a "$LOG"
  fi
  npm run render:video >> "$LOG" 2>&1
  rc=$?
  dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 out/demo/Demo_Video_Final.mp4 2>/dev/null || echo 0)
  echo "VIDEO attempt $attempt finished rc=$rc duration=$dur" | tee -a "$LOG"
  if [ "$rc" -eq 0 ]; then
    ok=$(awk -v d="$dur" 'BEGIN{print (d>=70)?1:0}')
    if [ "$ok" -eq 1 ]; then video_ok=1; break; fi
  fi
  echo "VIDEO attempt $attempt FAILED — retrying in 60s..." | tee -a "$LOG"
  attempt=$((attempt+1))
  sleep 60
done

if [ "$video_ok" -eq 1 ]; then
  echo "=== VIDEO COMPLETE — starting captions (up to 2 attempts) ===" | tee -a "$LOG"
  cattempt=1
  while [ $cattempt -le 2 ]; do
    echo "--- CAPTIONS attempt $cattempt/2 started $(date '+%T') ---" | tee -a "$LOG"
    npm run render:captions >> "$LOG" 2>&1
    crc=$?
    if [ "$crc" -eq 0 ] && [ -f out/demo/Demo_Video_Final_With_Captions.mp4 ]; then
      echo "=== ALL DONE $(date '+%F %T') — Demo_Video_Final_With_Captions.mp4 ready ===" | tee -a "$LOG"
      exit 0
    fi
    echo "CAPTIONS attempt $cattempt FAILED (rc=$crc) — retrying in 60s..." | tee -a "$LOG"
    cattempt=$((cattempt+1))
    sleep 60
  done
  echo "=== CAPTIONS FAILED after 2 attempts — video file itself is complete ===" | tee -a "$LOG"
  exit 0
else
  echo "=== VIDEO FAILED after 3 attempts — giving up, see log ===" | tee -a "$LOG"
  exit 1
fi
