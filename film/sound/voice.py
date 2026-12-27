"""
Builds the narration track from the best reading of every line, placed on the film's timeline, and writes the real times for the
subtitles (film/voice.json). A phrase is (take, from, to, second in the film); the split line lands word by word on its pictures.
"""
import json, sys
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
LONG = 60.0
LIFT = {14: 1.0, 17: 1.6}                                     # lines that start under a full chord
def active(x):
    fr = 480; e = np.array([np.mean(x[i:i+fr]**2) for i in range(0, len(x)-fr, fr)]); return 10*np.log10(e[e > e.max()*10**-2.5].mean()+1e-12)
def build():
    takes = {t: load(f"eleven/voice/oliver{t}.mp3").mean(1) for t in (1, 2, 3)}
    track, times, notes = np.zeros(int(LONG*SR)), [], []
    for n, parts in enumerate(LINES):
        level = np.mean([active(takes[t][int(a*SR):int(b*SR)]) for t, a, b, _ in parts]); gain = 10**((-21.0+LIFT.get(n, 0)-level)/20)
        # single short words and the quiet opening keep a little of their softness
        for t, a, b, at in parts:
            x = takes[t][int(a*SR):int(b*SR)].copy()*gain; n, m = int(.012*SR), int(.045*SR)
            x[:n] *= np.sin(np.linspace(0, np.pi/2, n))**2; x[-m:] *= np.cos(np.linspace(0, np.pi/2, m))**2
            i = int(at*SR); track[i:i+len(x)] += x
        times.append([round(parts[0][3], 3), round(parts[-1][3]+parts[-1][2]-parts[-1][1]-parts[0][3], 3)]); notes.append(round(20*np.log10(gain), 1))
    return track, times, notes
def polish(x):
    board = Pedalboard([HighpassFilter(48), LowShelfFilter(120, 1.0, .7), PeakFilter(260, -2.0, .9), PeakFilter(3300, 1.4, .8), HighShelfFilter(9500, 1.2, .7),
                        Compressor(-26, 2.6, 12, 160), Compressor(-16, 4, 3, 80)])
    y = board(x.astype(np.float32), SR).astype(float)
    # de-esser: where 5.5-9.5 kHz jumps above the speech, that band is turned down
    sos = signal.butter(4, (5500, 9500), "bandpass", fs=SR, output="sos"); s = signal.sosfiltfilt(sos, y)
    env = lambda v, ms: np.sqrt(signal.sosfilt(signal.butter(1, 1000/ms/6.283, fs=SR, output="sos"), v**2).clip(1e-12))
    es, ey = env(s, 6), env(y, 40); over = np.clip(20*np.log10(es/(ey+1e-6)+1e-6)+9, 0, 8)*(es > .004)
    return y - s*(1-10**(-over/20))
if __name__ == "__main__":
    track, times, notes = build(); y = polish(track)
    json.dump(times, open("film/voice.json", "w")); np.save("mix/voice.npy", y.astype(np.float32))
    sys.path.insert(0, "film"); import cut
    for (a, d, w), g in zip(cut.VOICE, notes): print(f"{a:6.2f} – {a+d:6.2f}  {d:4.2f}s  gain {g:5.1f}  in '{cut.at(a)[0]}' … '{cut.at(a+d)[0]}'  {w}")
    print("peak", round(20*np.log10(np.abs(y).max()), 1))
