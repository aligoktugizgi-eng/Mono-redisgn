"""Where each effect really hits, how long it rings, how loud and how bright it is; and the gaps between the words of the split line."""
import subprocess, sys, glob
from pathlib import Path
import numpy as np
SR = 48000
def load(p):
    raw = subprocess.run(["ffmpeg","-v","error","-i",str(p),"-ac","2","-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1,2).astype(float)
if __name__ == "__main__":
    for p in sorted(glob.glob("eleven/sfx/*.mp3")):
        x = load(p); m = x.mean(1); fr = 240
        e = np.sqrt(np.array([np.mean(m[i:i+fr]**2) for i in range(0,len(m)-fr,fr)])+1e-14); db = 20*np.log10(e)
        rise = db[2:] - db[:-2]; top = db.max()
        cand = [i for i in np.argsort(-(rise + .6*(db[2:]-top))) if db[i+2] > top-26][:40]
        picks = []
        for i in cand:
            if all(abs(i-j) > 24 for j in picks): picks.append(i)
            if len(picks) == 4: break
        loud = np.where(db > top-40)[0]
        S = np.abs(np.fft.rfft(m))**2; q = np.fft.rfftfreq(len(m),1/SR); c = (S*q).sum()/S.sum()
        w = np.corrcoef(x[:,0],x[:,1])[0,1]
        print(f"{Path(p).stem:9s} {len(m)/SR:4.1f}s peak {20*np.log10(np.abs(x).max()+1e-9):5.1f} max at {db.argmax()*fr/SR:4.2f}  hits " + " ".join(f"{(i+1)*fr/SR:4.2f}({rise[i]:.0f}dB)" for i in sorted(picks)) + f"  sound {loud.min()*fr/SR:.2f}-{loud.max()*fr/SR:.2f}  centre {c:5.0f} Hz  stereo {w:.2f}")
    for take, a, b in ((1, 32.0, 35.45), (2, 31.25, 34.5), (3, 32.85, 35.65)):
        x = load(f"eleven/voice/oliver{take}.mp3").mean(1)[int(a*SR):int(b*SR)]; fr = 960
        db = 20*np.log10(np.sqrt(np.array([np.mean(x[i:i+fr]**2) for i in range(0,len(x)-fr,fr)]))+1e-7)
        print(f"take {take} from {a}: " + " ".join(f"{v:.0f}" for v in db))
