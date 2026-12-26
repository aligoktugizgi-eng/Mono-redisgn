import numpy as np
from PIL import Image
rng=np.random.default_rng(4); N=1024
def noise(n,cells,seed,octs=5,g=.5):
    r=np.random.default_rng(seed); out=np.zeros((n,n)); a=1;tot=0
    for o in range(octs):
        c=cells*2**o
        if c>n: break
        G=r.random((c,c)); t=np.arange(n)*c/n; i=t.astype(int); f=t-i; f=f*f*(3-2*f); j=(i+1)%c
        A=G[np.ix_(i,i)];B=G[np.ix_(i,j)];C=G[np.ix_(j,i)];D=G[np.ix_(j,j)]
        out+=a*((A*(1-f)+B*f)*(1-f)[:,None]+(C*(1-f)+D*f)*f[:,None]); tot+=a; a*=g
    return out/tot
def normal(h,s):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s
    n=np.stack([-dx,dy,np.ones_like(h)],2); n/=np.linalg.norm(n,axis=2,keepdims=True); return n*.5+.5
def save(a,name,q=84):
    im=Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)); im.save(name+'.png')
    im.save(name+'.webp',quality=q,method=6); im.resize((N//2,N//2),Image.LANCZOS).save(name+'-sm.webp',quality=q,method=6)
# ---- cut concrete: sawn aggregate in cement paste
grain=rng.random((N,N)); fine=noise(N,64,1,4); mot=noise(N,5,2,6); mid=noise(N,24,3,5)
val=.36+.10*(mot-.5)+.09*(fine-.5)+.07*(grain-.5)
col=val[...,None]*np.array([.97,1.0,1.04]); H=.5+.05*(grain-.5)+.12*(fine-.5)
pal=np.array([[.50,.50,.50],[.35,.36,.38],[.60,.58,.54],[.24,.25,.27],[.43,.42,.40],[.58,.57,.55],[.28,.31,.35]])
occ=np.zeros((N,N),bool); Y,X=np.mgrid[0:N,0:N]; cnt=0
for R,tries,gap in((54,60,6),(40,190,5),(28,480,4),(19,1100,4),(11,2600,3),(6,5000,2)):
    for _ in range(tries):
        cx,cy=rng.integers(0,N,2); r=R*rng.uniform(.75,1.15); m=int(r*1.5)+3
        ys=np.arange(cy-m,cy+m+1)%N; xs=np.arange(cx-m,cx+m+1)%N; ix=np.ix_(ys,xs)
        yy,xx=np.mgrid[-m:m+1,-m:m+1].astype(float); th=rng.uniform(0,np.pi); e=rng.uniform(.62,1)
        u=(xx*np.cos(th)+yy*np.sin(th)); v=(-xx*np.sin(th)+yy*np.cos(th))/e
        a=np.arctan2(v,u); k=rng.integers(5,8); ph=rng.uniform(0,6.3,4)
        edge=np.cos(np.pi/k)/np.cos((a+ph[0])%(2*np.pi/k)-np.pi/k)           # facetted outline
        rad=r*(.55*edge+.45)*(1+.06*np.sin(3*a+ph[1])+.05*np.sin(5*a+ph[2])+.03*np.sin(9*a+ph[3]))
        d=rad-np.hypot(u,v)
        if occ[ix][d>-gap].any(): continue
        mask=np.clip(d/1.6+.5,0,1); occ[ix]|=d>0
        c=pal[rng.integers(len(pal))]*rng.uniform(.8,1.12)
        s=mot[ix]*.5+fine[ix]*.5; g2=(grain[ix]+np.roll(grain,1,0)[ix]+np.roll(grain,1,1)[ix])/3; tex=1+.9*(s-.5)+rng.uniform(.1,.7)*(g2-.5)
        if rng.random()<0: tex=tex+.22*(np.sin((u*.6+8*mid[ix])*30/r)>.86)      # veins
        rim=1-.35*np.exp(-np.clip(d,0,None)/2.2)
        cc=c*(tex*rim)[...,None]; col[ix]=col[ix]*(1-mask[...,None])+cc*mask[...,None]
        H[ix]=H[ix]*(1-mask)+(.62+.05*(s-.5))*mask; cnt+=1
for _ in range(420):                                                               # air voids
    cx,cy=rng.integers(0,N,2); r=rng.gamma(2,1.3)+1.2; m=int(r)+3
    ix=np.ix_(np.arange(cy-m,cy+m+1)%N,np.arange(cx-m,cx+m+1)%N); yy,xx=np.mgrid[-m:m+1,-m:m+1]
    k=np.clip(r-np.hypot(xx,yy)+.5,0,1)*~occ[ix]; col[ix]*=(1-.72*k)[...,None]; H[ix]-=.35*k
print('stones',cnt,'cover',occ.mean())
save(col,'concrete-cut'); save(normal(H,3.2),'concrete-cut-n',88)
# ---- cast concrete surface
H=.5+.5*(mot-.5)+.35*(mid-.5)+.14*(fine-.5)+.08*(grain-.5)
v=.40+.24*(mot-.5)+.12*(mid-.5)+.05*(grain-.5); 
for _ in range(900):
    cx,cy=rng.integers(0,N,2); r=rng.gamma(1.6,1.2)+1; m=int(r)+3
    ix=np.ix_(np.arange(cy-m,cy+m+1)%N,np.arange(cx-m,cx+m+1)%N); yy,xx=np.mgrid[-m:m+1,-m:m+1]
    k=np.clip(r-np.hypot(xx,yy)+.5,0,1); v[ix]*=1-.5*k; H[ix]-=.12*k
save(v[...,None]*np.array([.97,1,1.04]),'concrete-cast'); save(normal(H,5),'concrete-cast-n',72)
# ---- quartz broadcast in resin
M=512; pts=rng.random((9000,2))*M; best=np.full((M,M),9.); idx=np.zeros((M,M),int)
for k,(px,py) in enumerate(pts):
    ix_=np.arange(int(px)-6,int(px)+7); iy=np.arange(int(py)-6,int(py)+7); d=np.hypot(ix_[None]-px,iy[:,None]-py); g=np.ix_(iy%M,ix_%M)
    b=best[g]; w=d<b; b[w]=d[w]; best[g]=b; t=idx[g]; t[w]=k; idx[g]=t
tilt=rng.normal(0,.32,(9000,2)); br=rng.uniform(.55,1.25,9000); br[rng.random(9000)<.07]=2.1
n=np.stack([tilt[idx,0],tilt[idx,1],np.ones((M,M))],2); n/=np.linalg.norm(n,axis=2,keepdims=True)
q=np.clip(br[idx]*(1-.10*best)*.42,0,1)
Image.fromarray((np.repeat(q[...,None],3,2)*255).astype(np.uint8)).save('quartz.webp',quality=82,method=6)
Image.fromarray(((n*.5+.5)*255).astype(np.uint8)).save('quartz-n.webp',quality=86,method=6)
