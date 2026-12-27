"""Which notes sound in each bar (72 BPM, 3.333 s a bar), and where the hits are."""
import subprocess, sys, numpy as np
from scipy.signal import find_peaks
N = "C C# D Eb E F F# G Ab A Bb B".split()
def load(f, sr=22050):
    raw = subprocess.run(["ffmpeg","-v","error","-i",f,"-ac","1","-ar",str(sr),"-f","f32le","-"],capture_output=True).stdout
    return np.frombuffer(raw,np.float32), sr
for f in sys.argv[1:]:
    x, sr = load(f); bar = 60/72*4
    print(f.split('/')[-1])
    n = 8192; fr = np.fft.rfftfreq(n,1/sr); ok = (fr>55)&(fr<2000); pc = np.round(12*np.log2(np.maximum(fr,1)/440)).astype(int)%12; pc=(pc+9)%12
    for b in range(18):
        seg = x[int(b*bar*sr):int((b+1)*bar*sr)]
        if len(seg)<n: break
        c=np.zeros(12); low=np.zeros(12)
        for i in range(0,len(seg)-n,n//2):
            S=np.abs(np.fft.rfft(seg[i:i+n]*np.hanning(n)))**1.0
            np.add.at(c,pc[ok],S[ok]); l=(fr>30)&(fr<160); np.add.at(low,pc[l],S[l])
        o=np.argsort(-c)[:5]; print(f"  bar {b:2d} {b*bar:5.1f}s  "+" ".join(f"{N[k]}:{c[k]/c.max():.2f}" for k in o)+f"   bass {N[low.argmax()]}  level {20*np.log10(np.sqrt(np.mean(seg**2))+1e-9):.1f}")
    h=256; e=np.array([np.sum(np.abs(np.fft.rfft(x[i:i+1024]*np.hanning(1024)))[5:]) for i in range(0,len(x)-1024,h)]); d=np.maximum(0,np.diff(np.log(e+1e-3))); 
    p,_=find_peaks(d,height=.35,distance=int(.25*sr/h)); print("  hits:", " ".join(f"{(k+1)*h/sr+.02:.2f}" for k in p[:70]))
