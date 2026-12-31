#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
slug=$1; out="../videos/$slug/out"
fps=${BLENDER_FPS:-24}; width=${BLENDER_WIDTH:-720}; height=${BLENDER_HEIGHT:-1280}
python3 ../pipeline/check_script.py "../videos/$slug/script.json"
python3 tts.py "$slug"
blender --background --factory-startup --python-exit-code 1 --python blender_reel.py -- --slug "$slug" --out "$out" --fps "$fps" --width "$width" --height "$height" --samples 12 --preview
blender --background --factory-startup --python-exit-code 1 --python blender_reel.py -- --slug "$slug" --out "$out" --fps "$fps" --width "$width" --height "$height" --samples 12
python3 compose_blender.py "$slug" --fps "$fps" --width 1080 --height 1920
