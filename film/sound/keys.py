"""Notes present in each half bar: the strongest pitch classes and the bass note."""
import sys, numpy as np
from hits import load, SR
from scipy import signal
N="C C# D D# E F F# G G# A A# B".split()
def notes(x, a, b):
    s=x[int(a*SR):int(b*SR)].mean(1); n=2**17; S=np.abs(np.fft.rfft(s*np.hanning(len(s)), n)); q=np.fft.rfftfreq(n,1/SR); c=np.zeros(12); low=[]
    for m in range(26,97):
        f=440*2**((m-69)/12); i=(q>f*2**(-.4/12))&(q<f*2**(.4/12)); v=S[i].max()
        c[m%12]+=v**2; 
        if m<56: low.append((v,m))
    v,m=max(low); c/=c.max(); order=np.argsort(-c)[:6]
    return f"bass {N[m%12]}{m//12-1:<2d} | "+" ".join(f"{N[i]}{c[i]:.2f}" for i in order if c[i]>.03)
for p in sys.argv[1:]:
    x=load(p); print(p, f"{len(x)/SR:.1f}s")
    step=float(3.3333)
    for k in range(int(len(x)/SR/step)):
        a=k*step; e=20*np.log10(np.sqrt(np.mean(x[int(a*SR):int((a+step)*SR)]**2))+1e-9); print(f"  {a:5.1f}  {e:6.1f} dB  {notes(x,a,a+step)}")
