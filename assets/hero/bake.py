import bpy, sys, numpy as np, math, json, time
src=open('scene.py').read().split("r=sc.render;")[0]
sys.argv=['x','16','9','1','-0.2','x','22','0']
exec(src)
SPP=int(__import__('os').environ.get('SPP','192'))
mats=['steel','beam','l0','l1','l2','l3','wood','wall']
boxes=[]
for o in list(sc.objects):
    if o.type!='MESH': continue
    m=o.data.materials[0].name
    if m in('floor','light','door'): continue
    if m=='wall' and o.scale.x<1: continue   # side walls stay as plain occluders
    boxes.append((np.array(o.location),np.array(o.scale),mats.index(m))); bpy.data.objects.remove(o)
V=[];F=[];M=[];N0=[];FID=[]
nv=0
for bi,(c,s,m) in enumerate(boxes):
    near=c[1]<9; far=c[1]>26
    for ax in range(3):
        for sg in(-1,1):
            u,v=[a for a in range(3) if a!=ax]
            if m==7: st=.7 if sg*1 and ax!=1 else 1.5
            elif m in(2,3,4,5): st=.34 if near else (.6 if not far else 1.3)
            elif m==6: st=.6 if near else 1.3
            else: st=.6 if near else (1.0 if not far else 1.9)
            if m==7 and not((ax==2 and sg<0 and c[2]>10) or (ax==1 and sg<0)): st=60
            nu=max(1,math.ceil(s[u]/st)); nw=max(1,math.ceil(s[v]/st))
            if m==7 and st<60:
                nu=min(nu,64); nw=min(nw,90)
            # visibility from the aisle: camera and its mirror image
            side=np.sign(c[0]) if abs(c[0])>.3 else 0
            keep=True
            if ax==1 and sg>0: keep=False
            if ax==0 and side and sg==side: keep=False
            if ax==2 and sg>0 and c[2]+s[2]/2>1.9: keep=False
            if ax==2 and sg<0 and c[2]-s[2]/2<.15: keep=False
            if m==7 and st==60: keep=False
            if ax==0 and sg==-side and m==6 and far: keep=True
            iu=np.linspace(-.5,.5,nu+1); iw=np.linspace(-.5,.5,nw+1)
            P=np.zeros(((nu+1)*(nw+1),3)); G=np.array([(a,b) for a in iu for b in iw])
            P[:,ax]=c[ax]+sg*s[ax]/2; P[:,u]=c[u]+G[:,0]*s[u]; P[:,v]=c[v]+G[:,1]*s[v]
            flip=(sg>0)==(ax==1)
            for a in range(nu):
                for b_ in range(nw):
                    q=[a*(nw+1)+b_,(a+1)*(nw+1)+b_,(a+1)*(nw+1)+b_+1,a*(nw+1)+b_+1]
                    if flip: q=q[::-1]
                    F.append([nv+i for i in q]); M.append(m); FID.append(keep)
            V.append(P); nv+=len(P)
V=np.concatenate(V); F=np.array(F); M=np.array(M); FID=np.array(FID)
print('verts',len(V),'quads',len(F),'kept',FID.sum(),flush=True)
me=bpy.data.meshes.new('bake'); me.from_pydata(V.tolist(),[],F.tolist()); 
for n in mats: me.materials.append(bpy.data.materials[n])
me.polygons.foreach_set('material_index',M.astype(np.int32)); me.update()
at=me.color_attributes.new('Col','FLOAT_COLOR','CORNER'); me.color_attributes.active_color=at
ob=bpy.data.objects.new('bake',me); sc.collection.objects.link(ob)
bpy.context.view_layer.objects.active=ob; ob.select_set(True)
sc.render.engine='CYCLES'; sc.cycles.samples=SPP; sc.cycles.max_bounces=5; sc.cycles.use_denoising=False
bk=sc.render.bake; bk.target='VERTEX_COLORS'; bk.view_from='ACTIVE_CAMERA'
t=time.time(); bpy.ops.object.bake(type='COMBINED'); print('bake',time.time()-t,flush=True)
C=np.empty(len(me.loops)*4,np.float32); me.color_attributes['Col'].data.foreach_get('color',C); C=C.reshape(-1,4)[:,:3]
L=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',L)
S=np.zeros((len(V),3)); K=np.zeros(len(V)); np.add.at(S,L,C); np.add.at(K,L,1); S/=np.maximum(K,1)[:,None]
np.savez('baked.npz',V=V.astype(np.float32),F=F,M=M,K=FID,C=S.astype(np.float32))
print('pct',np.percentile(S.max(1),[50,90,99,99.9,100]))
