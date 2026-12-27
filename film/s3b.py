"""
Scene 3, close-ups of the layers while the floor is apart. "Concrete carries. Primer bonds. Resin seals."
    python s3b.py concrete|primer|resin|surface|hero out.exr width height spp
"""
from studio import *
from system import *
from groups import *

shot, out, W, H, SPP = sys.argv[1], sys.argv[2], *(int(x) for x in sys.argv[3:6])
start(W, H, SPP, bounces=(12, 6, 10, 2), clamp=8)
look_ = materials()
root, layers = floor(look_, crumbs=False)
earth = ground(rough=0.10, waves=(0.0006, .8, 2), size=400)
LIFT = {"primer": .40, "coating": .80, "topcoat": 1.22}
for name, h in LIFT.items(): layers[name].location.z = REST[name] + h
# azimuth, elevation, distance, target, lens, f-stop, focus shift
VIEWS = {
    "concrete": (.93, .20, 3.6, (.62, -.40, .285), 75, 1.5, -.30, .25),
    "primer":   (.50, .17, 3.7, (.46, -.42, REST["primer"] + LIFT["primer"] + .02), 70, 1.6, -.25, .1),
    "resin":    (.62, .20, 3.9, (.44, -.40, REST["coating"] + LIFT["coating"] + .27), 70, 1.8, -.25, .1),
}
VIEWS["surface"] = (.44, .30, 2.75, (.34, -.30, TOP - .05), 66, 1.4, -.22, .1)
VIEWS["resin"] = (.62, .27, 3.9, (.42, -.36, REST["coating"] + LIFT["coating"] + .22), 66, 1.8, -.25, .1)
VIEWS["primer"] = (.50, .235, 3.8, (.44, -.38, REST["primer"] + LIFT["primer"] - .06), 66, 1.6, -.25, .1)
VIEWS["hero"] = (.56, .20, 9.0, (.02, 0, .98), 62, 4.0, -.8, .1)      # the whole system, low in the frame, with room for a number above it
if shot in ("surface", "hero"):                              # the finished floor, layers together
    for name in LIFT: layers[name].location.z = REST[name]
az, el, dist, at, lens, stop, shift, turn = VIEWS[shot]
cam = camera(lens=lens, f=stop, focus=3); eye = orbit(at, az, el, dist); look(cam, eye, at); cam.data.dof.focus_distance = dist + shift
rig = empty("rig"); rig.rotation_euler = (0, 0, az); N = 32; groups = {}
for i in range(N):
    a = math.radians(-80 + 160 * i / (N - 1)); r = 6.0 + .02 * (i % 2)
    p = (r * math.sin(a), 24.0, .3 + r * math.cos(a) * .9)   # long lamps from above the camera far into the back, so flat tops mirror them too
    m = soft_strip(f"s{i:02d}", WHITE, 10); groups[f"s{i:02d}"] = [panel(f"s{i:02d}", p, (-math.sin(a), 0, -math.cos(a)), (2 * r * math.radians(160) / (N - 1), 60), m, up=(0, 1, 0), parent=rig)]
m = glow("rim", (.45, .66, 1.0), 14); groups["rim"] = [panel("rim", (5.4, 3.4, 2.4), (-1, -.62, -.22), (1.2, 3.0), m, parent=rig)]
m = glow("rimleft", (.45, .66, 1.0), 14); groups["rimleft"] = [panel("rimleft", (-5.4, 3.4, 2.4), (1, -.62, -.22), (1.2, 3.0), m, parent=rig)]
m = glow("front", WHITE, 16); groups["front"] = [panel("front", (3.4, -5.2, 2.3), (-.55, 1, -.33), (1.3, .9), m, parent=rig)]
m = glow("low", WHITE, 14); groups["low"] = [panel("low", (-3.6, -4.2, .8), (.75, 1, -.05), (.7, 1.4), m, parent=rig)]
# The lamps show in the floor itself, never in the ground, which stays jet black.
shine_only([o for o in bpy.data.objects if o.parent == rig], [o for o in bpy.data.objects if o.type == "MESH" and o != earth and o.parent != rig])
behind = empty("behind"); behind.rotation_euler.z = az; groups["haze"] = [haze(behind)[0]]
grouped(groups)
shoot_groups(out, W, H, SPP)
