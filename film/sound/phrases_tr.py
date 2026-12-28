"""Cut the Turkish takes into phrases (from the word times that came with them, then to where the sound really starts and ends) and measure each."""
import json, subprocess, sys
import numpy as np, parselmouth
WORDS = json.load(open("eleven/voice_tr/words.json"))
LINES = ["İlk duvardan önce", "İlk makineden önce", "Zemin vardır", "Taş", "Çelik", "Reçine", "Zemin bir yüzey değil", "bir sistemdir", "Beton taşır", "Astar bağlar", "Reçine korur",
         "Dar koridorda", "milimetrik düzlük", "Kimyasala yağa yüke direnç", "En ağır trafiğin altında", "performans", "Tasarım", "uygulama", "ve test", "tek ekipte",
         "Yirmi dokuz yılı aşkın süredir", "Otuz milyon metrekareyi aşkın zeminde", "Monoblok", "Her başarının", "sağlam bir zemini vardır"]
out = {}
for take in sys.argv[1:]:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f"eleven/voice_tr/all/{take}.mp3", "-ac", "1", "-ar", "48000", "-f", "f32le", "-"], capture_output=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float); sr = 48000; fr = 240
    e = 20 * np.log10(np.sqrt(np.array([np.mean(x[i:i + fr] ** 2) for i in range(0, len(x) - fr, fr)])) + 1e-7); step = fr / sr; top = np.percentile(e, 96); quiet = top - 40
    said = []; tag = False
    for w, a, b in WORDS[take]:
        if w.startswith("["): tag = True
        if not tag: said.append((w, a, b))
        if w.endswith("]"): tag = False
    rough, k = [], 0
    for line in LINES:
        n = len(line.split()); part = said[k:k + n]; k += n
        assert [p[0].strip("….,") for p in part] == line.split(), (part, line); rough.append((part[0][1], part[-1][2]))
    assert k == len(said)
    snd = parselmouth.Sound(x, sr); p = snd.to_pitch_ac(time_step=.01, pitch_floor=45, pitch_ceiling=260, voicing_threshold=.5); rows = []
    print(f"{take}: noise {np.percentile(e, 2) - top:.0f} dB")
    for i, (a, b) in enumerate(rough):
        lo = (rough[i - 1][1] + a) / 2 if i else 0; hi = (b + rough[i + 1][0]) / 2 if i + 1 < len(rough) else len(x) / sr
        idx = np.arange(int(max(lo, a - .12) / step), min(len(e), int(min(hi, b + .10) / step))); loud = idx[e[idx] > quiet]; s, t = loud.min() * step, (loud.max() + 1) * step; rows.append((round(s, 3), round(t, 3)))
        f0 = np.array([p.get_value_at_time(u) or np.nan for u in np.arange(s, t, .01)]); v = f0[~np.isnan(f0)]; seg = x[int(s * sr):int(t * sr)]
        S = np.abs(np.fft.rfft(seg * np.hanning(len(seg)))) ** 2; q = np.fft.rfftfreq(len(seg), 1 / sr); band = lambda c, d: 10 * np.log10(S[(q >= c) & (q < d)].sum() + 1e-12)
        print(f"  {i:2d} {s:6.2f}-{t:6.2f} {t - s:4.2f}s pitch {np.median(v):4.0f} end {np.nanmedian(v[-12:]):4.0f} level {20 * np.log10(np.sqrt(np.mean(seg ** 2))):6.1f} air {band(4000, 10000) - band(250, 2000):5.1f}  {LINES[i]}")
    out[take] = rows
json.dump(out, open("mix/phrases_tr.json", "w"))
