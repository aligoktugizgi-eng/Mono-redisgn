"""Pictures and numbers of the mix: loudness of every part over time, and which part stands in the voice's way."""
import sys; sys.path.insert(0,"film"); sys.path.insert(0,"mix")
import numpy as np, cv2, soundfile as sf
from scipy import signal
import cut
SR=48000; names=("voice","music","effects","air"); X={n:sf.read(f"mix/{n}.wav")[0].mean(1) for n in names}; out=sf.read("mix/film.wav")[0]
band=signal.butter(4,(300,5000),"bandpass",fs=SR,output="sos"); B={n:signal.sosfilt(band,X[n]) for n in names}
p=lambda x,a,b:10*np.log10(np.mean(x[int(a*SR):int(b*SR)]**2)+1e-12)
for s,d,w in cut.VOICE: v=p(B["voice"],s,s+d); print(f"{s:6.2f}  over music {v-p(B['music'],s,s+d):5.1f}  over effects {v-p(B['effects'],s,s+d):5.1f}  over air {v-p(B['air'],s,s+d):5.1f}   {w}")
W,H=1920,620; im=np.zeros((H,W,3),np.uint8); c={"voice":(255,255,255),"music":(230,160,70),"effects":(90,190,255),"air":(110,110,110)}
st=np.arange(0,60,60/W)
for n in names[::-1]:
    x=X[n]; e=np.array([p(x,max(0,t-.2),t+.2) for t in st]); pts=np.stack([np.arange(W),np.clip((-e-5)*6.0+60,40,H-1)],1).astype(np.int32); cv2.polylines(im,[pts],False,c[n],2,cv2.LINE_AA)
e=np.array([p(out.mean(1),max(0,t-.2),t+.2) for t in st]); cv2.polylines(im,[np.stack([np.arange(W),np.clip((-e-5)*6.0+60,40,H-1)],1).astype(np.int32)],False,(80,80,255),1,cv2.LINE_AA)
for n,s in cut.SHOTS: x=int(s/60*W); cv2.line(im,(x,0),(x,H),(60,60,60),1); cv2.putText(im,n[:7],(x+2,14),0,.38,(170,170,170),1,cv2.LINE_AA)
for d in range(10,95,10): y=int((d-5)*6+60); cv2.putText(im,f"-{d}",(2,y),0,.35,(120,120,120),1)
cv2.imwrite("mix/levels.png",im)
