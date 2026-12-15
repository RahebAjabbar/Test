#!/bin/sh
# Sci Lab — «ما تواجه الكيس الصعب وحدك» (Double Exposure). One command: photos → voice → score → picture → mix → master.
# Needs the five Instagram screenshots in $UPLOADS (the user's own photos) the first time; photos/ is kept after that.
set -e
LIB=/root/lemo-opuscar
HERE=$(cd "$(dirname "$0")" && pwd)
export LIB
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the library folder"; exit 1; }
PY="$LIB/.venv/bin/python"; SIZE=1080x1920; FPS=30
cd "$HERE"; mkdir -p out
[ -f photos/final.jpg ] || "$PY" -I tools/photos.py "$UPLOADS" photos
"$PY" "$LIB/core/audio/sampler.py" --need violas violins cellos harp glockenspiel
# narration: Microsoft edge-tts, Iraqi Arabic voice (online; cached in voice/out/.cache)
"$PY" tools/tts_ar.py voice/lines.json voice/out --voice ar-IQ-BasselNeural --rate=-6%
"$PY" score.py
cd "$LIB"
node core/render/events.mjs "$HERE" --size $SIZE
node core/render/video.mjs "$HERE" --fps $FPS --workers 3 --size $SIZE --out "$HERE/out/video.mp4"
cd "$HERE"
"$PY" mix.py
"$PY" tools/subs.py && "$PY" "$LIB/core/render/srt.py" out/cues.json subtitles_ar.srt
sh "$LIB/core/render/mux.sh" out/video.mp4 out/mix.wav sci-lab-exposure.mp4 $FPS
ffmpeg -y -loglevel error -ss 27.5 -i sci-lab-exposure.mp4 -frames:v 1 -q:v 2 poster.jpg
echo "done: $HERE/sci-lab-exposure.mp4"
