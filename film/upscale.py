"""Upscale official photos 4x with Real-ESRGAN (x4plus) on the CPU, then fit them to the size the film needs.
   python upscale.py in.png out.png [target_width]"""
import sys, time, numpy as np, ncnn
from PIL import Image
M='/tmp/claude-0/s/629778717430/scratchpad/models/realesrgan-x4plus'
def load(threads=4):
    net=ncnn.Net(); net.opt.use_vulkan_compute=False; net.opt.num_threads=threads; net.opt.use_fp16_storage=False; net.opt.use_bf16_storage=True
    net.load_param(M+'.param'); net.load_model(M+'.bin'); return net
def run(net,a):
    # The tile must stay referenced: ncnn reads its memory without copying it, and a freed tile turns into bright rubbish.
    keep=np.ascontiguousarray(a.transpose(2,0,1).astype(np.float32)); ex=net.create_extractor(); ex.input('data', ncnn.Mat(keep).clone()); r,o=ex.extract('output'); return np.array(o).transpose(1,2,0)
def upscale(net,a,tile=200,pad=10,log=True):
    H,W,_=a.shape; out=np.zeros((H*4,W*4,3),np.float32); p=np.pad(a,((pad,pad),(pad,pad),(0,0)),mode='reflect'); t=time.time(); n=0; total=-(-H//tile)*-(-W//tile)
    for y in range(0,H,tile):
        for x in range(0,W,tile):
            h,w=min(tile,H-y),min(tile,W-x); r=run(net,p[y:y+h+2*pad,x:x+w+2*pad]); out[y*4:(y+h)*4,x*4:(x+w)*4]=r[pad*4:(pad+h)*4,pad*4:(pad+w)*4]; n+=1
            if log and n%5==0: print(f'{n}/{total} {time.time()-t:.0f}s',flush=True)
    return out.clip(0,1)
def check(small,big):
    """Shrunk back to the original's size the result must match it. Returns the largest difference of any 12 px area."""
    back=np.asarray(big.resize(small.size,Image.BOX)).astype(np.float32)/255; d=np.abs(back-np.asarray(small).astype(np.float32)/255).mean(-1)
    h,w=(x//12*12 for x in d.shape); return float(d[:h,:w].reshape(h//12,12,w//12,12).mean((1,3)).max())
if __name__=='__main__':
    net=load(); im=Image.open(sys.argv[1]).convert('RGB'); a=np.asarray(im).astype(np.float32)/255
    if sys.argv[2]=='test':
        t=time.time(); r=run(net,a[300:420,300:420]); print('120px tile', r.shape, round(time.time()-t,2),'s', r.min(), r.max()); sys.exit()
    o=upscale(net,a); im=Image.fromarray((o*255+.5).astype(np.uint8)); w=int(sys.argv[3]) if len(sys.argv)>3 else im.width
    im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS); worst=check(Image.open(sys.argv[1]).convert('RGB'),im); print('largest difference',round(worst,3))
    if worst>=.12: im.save(sys.argv[2].replace('.png','.check.png')); print('kept for a look by eye')      # a broken tile differs by .3 and more
    else: im.save(sys.argv[2]); print('saved',im.size)
