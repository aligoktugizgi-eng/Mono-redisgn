import numpy as np, json, struct
d=np.load('baked.npz'); V,F,K,C=d['V'],d['F'],d['K'],d['C']
F=F[K]; used=np.unique(F); mp=np.full(len(V),-1); mp[used]=np.arange(len(used)); F=mp[F]; V=V[used]; C=C[used]
P=np.stack([V[:,0],V[:,2],-V[:,1]],1).astype('<f4')
E=np.clip(np.sqrt(np.clip(C,0,8)/8),0,1); E=np.concatenate([np.round(E*65535),np.full((len(E),1),65535)],1).astype('<u2')
I=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]).astype('<u4').ravel()
b=P.tobytes()+E.tobytes()+I.tobytes()
o1,o2=P.nbytes,P.nbytes+E.nbytes
g={"asset":{"version":"2.0"},"scene":0,"scenes":[{"nodes":[0]}],"nodes":[{"mesh":0,"name":"Aisle"}],"materials":[{"name":"Baked","doubleSided":True}],
"meshes":[{"primitives":[{"attributes":{"POSITION":0,"COLOR_0":1},"indices":2,"material":0}]}],
"buffers":[{"byteLength":len(b)}],"bufferViews":[{"buffer":0,"byteOffset":0,"byteLength":P.nbytes,"target":34962},{"buffer":0,"byteOffset":o1,"byteLength":E.nbytes,"target":34962},{"buffer":0,"byteOffset":o2,"byteLength":I.nbytes,"target":34963}],
"accessors":[{"bufferView":0,"componentType":5126,"count":len(P),"type":"VEC3","min":P.min(0).tolist(),"max":P.max(0).tolist()},{"bufferView":1,"componentType":5123,"normalized":True,"count":len(P),"type":"VEC4"},{"bufferView":2,"componentType":5125,"count":len(I),"type":"SCALAR"}]}
j=json.dumps(g).encode(); j+=b' '*(-len(j)%4); b+=b'\0'*(-len(b)%4)
open('raw.glb','wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(b))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(b),b'BIN\0')+b)
print(len(P),len(I)//3)
