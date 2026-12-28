#!/bin/bash
# deliver.sh FOLDER WIDTH [NAME] : exports the film into out/FOLDER and encodes the files to hand over into out/final, English and Turkish
cd "$(dirname "$0")/.." || exit 1
set -e
N=${3:-MONOBLOK_film}
[ -n "$SKIP_EXPORT" ] || venv/bin/python film/export.py $2 out/$1
mkdir -p out/final
BT="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart -c:a aac -b:a 320k -ar 48000"
for l in EN TR; do
  t=; [ $l = EN ] || t=-tr
  [ -e out/$1/subtitled$t.mov ] || continue
  ffmpeg -v error -y -i out/$1/subtitled$t.mov -vf "scale=1920:1080:flags=lanczos+accurate_rnd,format=yuv420p" -c:v libx264 -preset slow -crf 18 -maxrate 20M -bufsize 40M -profile:v high $BT out/final/${N}_${l}_1080p.mp4
  if [ "$2" -ge 3840 ]; then
    for k in subtitled clean; do
      ffmpeg -v error -y -i out/$1/$k$t.mov -c:v libx265 -preset medium -crf 18 -pix_fmt yuv420p10le -tag:v hvc1 -x265-params "log-level=error:aq-mode=3:no-sao=1:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited:vbv-maxrate=70000:vbv-bufsize=140000" $BT out/final/${N}_${l}_4K_$k.mp4
    done
  fi
done
venv/bin/python film/subtitles.py out/final
ls -la out/final
