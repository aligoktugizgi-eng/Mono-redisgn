"""
Builds the narration track from the best reading of every line, placed on the film's timeline, and writes the real times for the
subtitles (film/voice.json). A phrase is (take, from, to, second in the film[, dB louder]); the split line lands word by word on its pictures.
"""
import json, os, sys
import numpy as np
from hits import load, SR
from scipy import signal
from pedalboard import Pedalboard, Compressor, HighpassFilter, LowShelfFilter, HighShelfFilter, PeakFilter, Limiter
LINES = [
    [(1, 0.09, 1.60, 1.92)], [(1, 2.46, 3.88, 4.02)], [(1, 4.74, 5.75, 6.50)],
    [(1, 6.69, 7.40, 9.05)], [(1, 8.18, 8.84, 13.12)], [(1, 9.61, 10.20, 14.85)],
    [(1, 11.23, 13.08, 17.05)], [(1, 13.67, 14.58, 19.92)],
    [(2, 15.08, 16.37, 22.85)], [(2, 16.93, 18.10, 24.50)], [(2, 18.55, 19.84, 26.42)],
    [(2, 20.48, 23.45, 32.95)], [(1, 24.62, 28.18, 36.20)], [(2, 28.53, 30.70, 40.30)],
    [(2, 31.25, 31.77, 42.95), (2, 31.785, 32.29, 43.84), (2, 32.31, 33.10, 44.58), (2, 33.13, 34.42, 45.40)],
    [(2, 34.44, 36.20, 46.98)], [(2, 36.61, 39.25, 49.76)], [(2, 39.83, 40.66, 53.42)], [(2, 41.41, 44.20, 54.78)]]
# Turkish: voice "Ahmet", two takes; the list line and the long sentence are placed part by part on their pictures
LINES_TR = [
    [(1, 0.12, 1.55, 1.92)], [(1, 2.38, 3.68, 4.02)], [(1, 4.50, 5.52, 6.50)],
    [(2, 6.74, 7.32, 9.05)], [(1, 8.53, 9.08, 13.12)], [(1, 10.22, 10.86, 14.85)],
    [(2, 11.66, 13.45, 17.05)], [(2, 14.09, 15.10, 19.92)],
    [(2, 16.26, 17.31, 22.88)], [(2, 18.06, 19.05, 24.54)], [(2, 19.74, 20.74, 26.42)],
    [(1, 22.53, 25.08, 32.95)], [(1, 25.99, 28.64, 36.20)], [(1, 29.51, 31.07, 40.10), (1, 31.28, 32.16, 41.74)],
    [(2, 32.50, 33.18, 42.90), (2, 33.50, 34.27, 43.74), (2, 34.50, 35.21, 44.62), (2, 35.47, 36.27, 45.34, 3.0)],
    [(1, 37.55, 39.42, 47.02)], [(1, 39.98, 42.42, 49.80)], [(1, 43.29, 44.03, 53.42)], [(1, 44.95, 47.60, 54.78)]]
LANG = os.environ.get("FILM_LANG", "en"); TAG = "" if LANG == "en" else "_" + LANG
TAKES = {"en": (LINES, "eleven/voice/oliver{}.mp3", 1.0), "tr": (LINES_TR, "eleven/voice_tr/all/ahmet{}.mp3", -1.0)}
LONG = 60.0
LIFT = {14: 1.0, 17: 1.6}                                     # lines that start under a full chord
def active(x):
    fr = 480; e = np.array([np.mean(x[i:i+fr]**2) for i in range(0, len(x)-fr, fr)]); return 10*np.log10(e[e > e.max()*10**-2.5].mean()+1e-12)
def build():
    lines, files, _ = TAKES[LANG]; takes = {t: load(files.format(t)).mean(1) for t in {q[0] for l in lines for q in l}}
    track, times, notes = np.zeros(int(LONG*SR)), [], []
    for n, parts in enumerate(lines):
        level = np.mean([active(takes[t][int(a*SR):int(b*SR)]) for t, a, b, *_ in parts]); gain = 10**((-21.0+LIFT.get(n, 0)-level)/20)
        # single short words and the quiet opening keep a little of their softness
        for t, a, b, at, *up in parts:
            x = takes[t][int(a*SR):int(b*SR)].copy()*gain*10**(sum(up)/20); n, m = int(.012*SR), int(.045*SR)
            x[:n] *= np.sin(np.linspace(0, np.pi/2, n))**2; x[-m:] *= np.cos(np.linspace(0, np.pi/2, m))**2
            i = int(at*SR); track[i:i+len(x)] += x
        times.append([round(parts[0][3], 3), round(parts[-1][3]+parts[-1][2]-parts[-1][1]-parts[0][3], 3)]); notes.append(round(20*np.log10(gain), 1))
    return track, times, notes
def polish(x, chest=1.0):
    board = Pedalboard([HighpassFilter(48), LowShelfFilter(120, chest, .7), PeakFilter(260, -2.0, .9), PeakFilter(3300, 1.4, .8), HighShelfFilter(9500, 1.2, .7),
                        Compressor(-26, 2.6, 12, 160), Compressor(-16, 4, 3, 80)])
    y = board(x.astype(np.float32), SR).astype(float)
    # de-esser: where 5.5-9.5 kHz jumps above the speech, that band is turned down
    sos = signal.butter(4, (5500, 9500), "bandpass", fs=SR, output="sos"); s = signal.sosfiltfilt(sos, y)
    env = lambda v, ms: np.sqrt(signal.sosfilt(signal.butter(1, 1000/ms/6.283, fs=SR, output="sos"), v**2).clip(1e-12))
    es, ey = env(s, 6), env(y, 40); over = np.clip(20*np.log10(es/(ey+1e-6)+1e-6)+9, 0, 8)*(es > .004)
    return y - s*(1-10**(-over/20))
if __name__ == "__main__":
    track, times, notes = build(); y = polish(track, TAKES[LANG][2])
    json.dump(times, open(f"film/voice{TAG}.json", "w")); json.dump([[at, b - a] for l in TAKES[LANG][0] for _, a, b, at, *_u in l], open(f"mix/parts{TAG}.json", "w")); np.save(f"mix/voice{TAG}.npy", y.astype(np.float32))
    sys.path.insert(0, "film"); import cut
    for (a, d, w), g in zip(cut.VOICE, notes): print(f"{a:6.2f} – {a+d:6.2f}  {d:4.2f}s  gain {g:5.1f}  in '{cut.at(a)[0]}' … '{cut.at(a+d)[0]}'  {w}")
    print("peak", round(20*np.log10(np.abs(y).max()), 1))
