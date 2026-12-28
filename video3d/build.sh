#!/usr/bin/env bash
# 台本 → 動画。 usage: bash video3d/build.sh <slug>   → videos/<slug>/out/<slug>.mp4 と .jpg（表紙）と .caption.txt
# チェックで ✗ があれば、動画を撮らずに止まる（直してからやり直す）
set -euo pipefail
cd "$(dirname "$0")"; S=$1; D=../videos/$S/out; J=${JOBS:-$(nproc)}
python3 ../pipeline/check_script.py "../videos/$S/script.json"
python3 tts.py "$S"
python3 check.py "$S"
python3 sfx.py "$D/timed.json" "$D/sfx.wav"
python3 - "$D" <<'P'
import json, subprocess, sys
d = sys.argv[1]; T = json.load(open(d + "/timed.json")); n = len(T["scenes"]); ins = []
for i in range(n): ins += ["-i", f"{d}/vo{i}.wav"]
f = ";".join(f"[{i}:a]aresample=48000,adelay={int(s['start']*1000)}:all=1[a{i}]" for i, s in enumerate(T["scenes"])) + ";" + "".join(f"[a{i}]" for i in range(n)) + f"amix=inputs={n}:normalize=0,apad=whole_dur={T['total']}[vo]"
subprocess.run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", f, "-map", "[vo]", "-ac", "1", "-ar", "48000", d + "/vo.wav"], check=True)
P
ffmpeg -y -v error -i "$D/vo.wav" -i "$D/sfx.wav" -filter_complex "[1:a]volume=0.5[s];[0:a]asplit[v0][k];[s][k]sidechaincompress=threshold=0.05:ratio=4:attack=20:release=300[sd];[v0]volume=1.6[v];[v][sd]amix=inputs=2:normalize=0,loudnorm=I=-15:TP=-1.5[o]" -map "[o]" -ar 48000 "$D/mix.wav"
[ -n "${RESUME:-}" ] || rm -rf "$D/frames"
pids=(); for k in $(seq 0 $((J-1))); do WORKERS=$J WK=$k node shot.js "$S" frames & pids+=($!); done
for p in "${pids[@]}"; do wait "$p"; done
ffmpeg -y -v error -framerate 30 -i "$D/frames/%05d.jpg" -i "$D/mix.wav" -c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p -profile:v high -c:a aac -b:a 192k -movflags +faststart -shortest "$D/$S.mp4"
rm -rf "$D/frames"
python3 ../pipeline/thumb.py "../videos/$S/script.json" "$D/$S.mp4" "$D/$S.jpg"
python3 ../pipeline/caption.py "../videos/$S/script.json" "$D/$S.caption.txt"
echo "できました: videos/$S/out/$S.mp4"
