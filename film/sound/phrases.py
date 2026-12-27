"""Cut each narration take into its phrases and measure every phrase, so the best reading of each line can be chosen."""
import json, subprocess, sys
import numpy as np, parselmouth
from parselmouth.praat import call
sys.path.insert(0, "film")
import cut
WORDS = [w for _, _, w in cut.VOICE]
ROUGH = {1: [(.16,1.56),(2.6,3.88),(4.88,6.2),(6.8,7.38),(8.32,8.84),(9.68,10.18),(11.28,13.28),(13.73,14.58),(15.6,17.0),(17.48,18.68),(19.04,20.09),(20.96,24.24),(24.64,28.27),(29.24,31.37),(32.24,35.28),(35.41,37.36),(37.69,40.08),(40.88,41.55),(42.48,45.44)],
         2: [(.16,1.96),(2.72,4.28),(4.8,6.2),(6.8,7.72),(8.63,9.04),(9.52,10.44),(10.96,13.08),(13.42,14.68),(15.12,16.6),(16.96,18.32),(18.64,20.12),(20.67,23.76),(24.16,27.84),(28.78,30.76),(31.52,34.4),(34.53,36.56),(36.64,39.52),(39.92,40.96),(41.44,44.4)],
         3: [(.16,1.96),(2.48,4.28),(4.8,6.36),(7.04,8.04),(8.56,9.52),(10.0,11.04),(11.75,13.84),(14.24,15.56),(16.56,17.6),(18.05,19.32),(19.68,21.28),(21.84,25.04),(25.98,28.96),(30.15,32.32),(33.12,35.6),(36.0,37.84),(38.48,40.8),(41.75,42.68),(43.4,46.16)]}
out = {}
for take, rough in ROUGH.items():
    raw = subprocess.run(["ffmpeg","-v","error","-i",f"eleven/voice/oliver{take}.mp3","-ac","1","-ar","48000","-f","f32le","-"],capture_output=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float); sr = 48000
    fr = 480; e = 20*np.log10(np.sqrt(np.array([np.mean(x[i:i+fr]**2) for i in range(0,len(x)-fr,fr)]))+1e-7)
    top = np.percentile(e, 95); quiet = top - 38
    rows = []
    for i,(a,b) in enumerate(rough):
        lo = (rough[i-1][1]+a)/2 if i else 0; hi = (b+rough[i+1][0])/2 if i+1 < len(rough) else len(x)/sr
        # grow from the middle of the phrase to where the sound really starts and ends
        k = np.arange(int(max(0,a-.25)*100), int(min(len(e)/100, max(b, hi)+.0)*100)); loud = k[e[k] > quiet]
        s, t = loud.min()/100, (loud.max()+1)/100
        rows.append((s,t))
    out[take] = rows
    snd = parselmouth.Sound(x, sr); p = snd.to_pitch_ac(time_step=.01, pitch_floor=45, pitch_ceiling=260, voicing_threshold=.5)
    print(f"take {take}: noise floor {np.percentile(e,2)-top:.0f} dB")
    for i,(s,t) in enumerate(rows):
        f0 = np.array([p.get_value_at_time(u) or np.nan for u in np.arange(s,t,.01)]); v = f0[~np.isnan(f0)]
        seg = x[int(s*sr):int(t*sr)]; S = np.abs(np.fft.rfft(seg*np.hanning(len(seg))))**2; q = np.fft.rfftfreq(len(seg),1/sr)
        band = lambda a,b: 10*np.log10(S[(q>=a)&(q<b)].sum()+1e-12)
        end = np.nanmedian(v[-12:]) if len(v) > 12 else np.nan
        print(f"  {i+1:2d} {s:6.2f}-{t:6.2f} {t-s:4.2f}s  pitch {np.median(v):4.0f} end {end:4.0f}  range {12*np.log2(np.percentile(v,95)/np.percentile(v,5)):4.1f}  level {20*np.log10(np.sqrt(np.mean(seg**2))):5.1f}  air {band(4000,10000)-band(250,2000):5.1f}  {WORDS[i]}")
json.dump(out, open("mix/phrases.json","w"))
