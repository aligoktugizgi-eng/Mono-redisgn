"""python check_film.py film.mp4    looks for single odd frames, stutter, black or frozen stretches, and measures the sound"""
import subprocess
import sys

import cv2
import numpy as np

video, small = cv2.VideoCapture(sys.argv[1]), []
while True:
    ok, frame = video.read()
    if not ok:
        break
    small.append(cv2.cvtColor(cv2.resize(frame, (480, 270), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32))
f = np.array(small)
one, two = np.abs(f[1:] - f[:-1]).mean((1, 2)), np.abs(f[2:] - f[:-2]).mean((1, 2))
print(len(f), "frames,", len(f) / 24, "s")
print("odd single frames:", [round((n + 1) / 24, 2) for n in range(len(two)) if min(one[n], one[n + 1]) > .5 and two[n] < .75 * min(one[n], one[n + 1])])
print("sudden changes:", [(round((n + 1) / 24, 2), round(float(one[n]), 1)) for n in range(1, len(one) - 1) if one[n] > 3 * max(one[n - 1], one[n + 1], .4)])
near = np.array([np.median(one[max(0, n - 4):n + 5]) for n in range(len(one))])
print("stutter:", [round((n + 1) / 24, 2) for n in range(len(one)) if near[n] > .25 and one[n] < .3 * near[n]])
print("still for a moment:", [round((n + 1) / 24, 2) for n in range(len(one)) if one[n] < .004][:12])
light = f.mean((1, 2)); print("black:", [round(n / 24, 2) for n in range(len(f)) if light[n] < 1.2][::6])
text = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", sys.argv[1], "-vn", "-af", "ebur128=peak=true:framelog=quiet", "-f", "null", "-"], capture_output=True, text=True).stderr
print("sound:", " ".join(l.strip() for l in text.splitlines() if any(k in l for k in (" I:", "LRA:", "Peak:"))))
