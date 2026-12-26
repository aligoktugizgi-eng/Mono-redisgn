import bpy, sys, random, math
W,H,S,shift,out = int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),float(sys.argv[4]),sys.argv[5]
lens=float(sys.argv[6]); shy=float(sys.argv[7])
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def mat(n,c,r,m=0.0,e=None,es=0):
    M=bpy.data.materials.new(n); M.use_nodes=True; b=M.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=m
    if e: b.inputs['Emission Color'].default_value=(*e,1); b.inputs['Emission Strength'].default_value=es
    return M
steel=mat('steel',(.06,.13,.27),.4,.2); beam=mat('beam',(.09,.21,.38),.4,.2)
loads=[mat('l%d'%i,c,r) for i,(c,r) in enumerate([((.05,.085,.15),.5),((.09,.14,.22),.35),((.03,.05,.09),.6),((.2,.25,.32),.3)])]
wood=mat('wood',(.03,.035,.045),.8)
light=mat('light',(1,1,1),.5,0,(.62,.82,1),95)
wall=mat('wall',(.01,.016,.028),.8)
fl=mat('floor',(.008,.014,.026),.1); nt=fl.node_tree; b=nt.nodes['Principled BSDF']
b.inputs['Specular IOR Level'].default_value=.75
tc=nt.nodes.new('ShaderNodeTexCoord'); no=nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=.9; no.inputs['Detail'].default_value=8
mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=.07; mr.inputs['To Max'].default_value=.24
nt.links.new(tc.outputs['Object'],no.inputs['Vector']); nt.links.new(no.outputs[0],mr.inputs['Value']); nt.links.new(mr.outputs[0],b.inputs['Roughness'])
meshes={}
def box(x,y,z,sx,sy,sz,m):
    k=m.name
    if k not in meshes:
        bpy.ops.mesh.primitive_cube_add(size=1); o=bpy.context.object; mod=o.data; mod.materials.append(m); meshes[k]=mod; bpy.data.objects.remove(o)
    o=bpy.data.objects.new('b',meshes[k]); o.location=(x,y,z); o.scale=(sx,sy,sz); sc.collection.objects.link(o)
box(0,45,-.05,60,130,.1,fl)
A=1.35; D=1.1; BAY=2.8; LV=1.75; N=24; L=7
for s in(-1,1):
    for i in range(N+1):
        y=i*BAY-1.5
        for d in(0,D): box(s*(A+d),y,LV*L/2,.09,.09,LV*L,steel)
        for k in range(int(LV*L/1.0)): box(s*(A+D/2),y,.5+k,D,.03,.03,steel)
        if i==N: continue
        for l in range(L):
            z=l*LV+.12
            if l:
                for d in(0,D): box(s*(A+d),y+BAY/2,z-.07,.05,BAY,.12,beam)
            for p in range(3):
                if random.random()<.13: continue
                yy=y+.5+p*.9; h=random.uniform(.8,1.4)
                box(s*(A+D/2),yy,z+.06,1.05,.8,.11,wood)
                box(s*(A+D/2+random.uniform(-.02,.03)),yy,z+.12+h/2,1.0,.78,h,random.choice(loads))
for s in(-1,1): box(s*(A+D+.2),40,8,.1,130,18,wall)
TOP=LV*L+1.4
for i in range(12): box(0,i*5.6+1.2,TOP,.3,4.2,.05,light)
box(0,N*BAY+6,8,60,.2,18,wall); box(0,40,TOP+1,60,130,.1,wall)
# portal light at the far end
box(0,N*BAY+5.7,2.1,1.7,.05,4.2,mat('door',(1,1,1),.5,0,(.45,.72,1),2.2))
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(.01,.02,.04,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.6
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
co.location=(0,-2.2,1.25); co.rotation_euler=(math.pi/2,0,0); cam.lens=lens; cam.shift_x=shift; cam.shift_y=shy
r=sc.render; r.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=S; sc.cycles.use_denoising=True; sc.cycles.max_bounces=5
r.use_persistent_data=True
r.resolution_x=W; r.resolution_y=H; r.filepath=out; r.image_settings.file_format='PNG'
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.35
bpy.ops.render.render(write_still=True)
