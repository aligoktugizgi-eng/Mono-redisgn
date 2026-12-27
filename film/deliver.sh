#!/bin/bash
# deliver.sh FOLDER WIDTH NAME : exports the film into out/FOLDER and encodes the files to hand over into out/final
cd "$(dirname "$0")/.." || exit 1
set -e
venv/bin/python film/export.py $2 out/$1
mkdir -p out/final
BT="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart -c:a aac -b:a 320k -ar 48000"
ffmpeg -v error -y -i out/$1/subtitled.mov -vf "scale=1920:1080:flags=lanczos+accurate_rnd,format=yuv420p" -c:v libx264 -preset slow -crf 17 -maxrate 24M -bufsize 48M -profile:v high $BT out/final/$3_1080p.mp4
if [ "$2" -ge 3840 ]; then
  for k in subtitled clean; do
    ffmpeg -v error -y -i out/$1/$k.mov -c:v libx265 -preset medium -crf 18 -pix_fmt yuv420p10le -tag:v hvc1 -x265-params "log-level=error:aq-mode=3:no-sao=1:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited:vbv-maxrate=70000:vbv-bufsize=140000" $BT out/final/$3_4K_$k.mp4
  done
fi
venv/bin/python film/subtitles.py out/final
ls -la out/final
