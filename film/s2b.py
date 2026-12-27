"""
Scene 2, steel: strips of hooked steel fibres, wire beside wire, on a black mirror. One render, an arch of light strips.
    python s2b.py out.exr width height spp
"""
from studio import *
from groups import *
import random

out, W, H, SPP = sys.argv[1], *(int(x) for x in sys.argv[2:5])
start(W, H, SPP, bounces=(8, 7, 0, 1), clamp=10)
random.seed(9)
L, R_, HOOK = 1.2, 0.0092, 0.105                             # one unit is 50 mm: a 60 mm fibre, 0.92 mm thick, hooked ends
steel = Material("steel", Base_Color=(0.70, 0.72, 0.76), Metallic=1.0, Roughness=0.15)
fine = steel.node("TexNoise", {"Scale": 60.0, "Detail": 3.0}); steel.link(steel.vector("MULTIPLY", steel.node("TexCoord").outputs["Object"], (0.12, 1.0, 1.0)), fine.inputs["Vector"])
steel.link(steel.maths("MULTIPLY_ADD", fine.outputs[0], 0.12, 0.09), steel.main.inputs["Roughness"])


def wire(h):
    """A hooked wire along x with rounded bends."""
    a = L / 2; raw = [(-a, h), (-a + HOOK, h), (-a + 2 * HOOK, 0), (a - 2 * HOOK, 0), (a - HOOK, h), (a, h)]
    curve = bpy.data.curves.new("wire", "CURVE"); curve.dimensions = "3D"; pts = [raw[0]]
    for p, q, r in zip(raw, raw[1:], raw[2:]):               # round every corner
        p, q, r = Vector((*p, 0)), Vector((*q, 0)), Vector((*r, 0)); e = .03
        s, t = q + (p - q).normalized() * e, q + (r - q).normalized() * e
        for k in range(7): u = k / 6; pts.append(tuple(((1 - u) ** 2 * s + 2 * u * (1 - u) * q + u * u * t)[:2]))
    pts.append(raw[-1]); s = curve.splines.new("POLY"); s.points.add(len(pts) - 1)
    for p, (x, z) in zip(s.points, pts): p.co = (x, 0, z, 1)
    curve.bevel_depth, curve.bevel_resolution, curve.use_fill_caps = R_, 7, True
    item = bpy.data.objects.new("wire", curve); bpy.context.scene.collection.objects.link(item); bpy.context.view_layer.update()
    mesh = bpy.data.meshes.new_from_object(item.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(item)
    mesh.materials.clear(); mesh.materials.append(steel.made)
    for f in mesh.polygons: f.use_smooth = True
    return mesh


mesh = wire(.055)
def strip(count, at, turn, tilt=(0, 0), flip=False, skew=.0):
    handle = empty("strip", place=at); handle.rotation_euler = (tilt[0], tilt[1], turn)
    for i in range(count):
        item = add("w", mesh, None, handle, (random.gauss(0, .0035) + skew * (i - count / 2) * R_ * 2, (i - (count - 1) / 2) * R_ * 2.03, random.gauss(0, .0007)))
        item.rotation_euler = (math.pi if flip else 0, 0, random.gauss(0, .0011))
    return handle


strip(46, (0.00, 0.02, R_), .50)
strip(40, (-.62, .98, R_), .72)
strip(42, (.80, .92, R_), .30, flip=True)
strip(38, (.16, .52, R_ * 3.1 + .055), 1.02, (0.0, 0.0))
strip(40, (-1.05, -.05, R_), .40, flip=True)
strip(36, (1.32, .16, R_), .66)
for at, turn in (((-.36, -.50, R_), .10), ((.42, -.50, R_), .92), ((.95, -.42, R_), .35)):
    strip(1, at, turn)
floor_ = Material("floor", Base_Color=(0.003, 0.0038, 0.006), Roughness=.035, IOR=1.45); floor_.waves(.0004, 2.0, 2); plane("floor", 60, floor_.made)

rig = empty("rig"); rig.rotation_euler = (0, 0, .25); N = 20; groups = {}
for i in range(N):
    a = math.radians(-82 + 164 * i / (N - 1)); r = 5.0; p = (r * math.sin(a), 1.2, .1 + r * math.cos(a))
    m = glow(f"s{i:02d}", WHITE, 9); groups[f"s{i:02d}"] = [panel(f"s{i:02d}", p, (-math.sin(a), 0, -math.cos(a)), (r * math.radians(164) / N * .72, 9), m, up=(0, 1, 0), parent=rig)]
m = glow("rim", (0.45, 0.66, 1.0), 22); groups["rim"] = [panel("rim", (.4, 5.2, 2.3), (0, -1, -.40), (6.5, .30), m)]
cam = camera(lens=100, f=1.0, focus=3)
eye, at = Vector((-.55, -2.75, 1.12)), Vector((.02, .10, .02)); look(cam, eye, at)
cam.data.dof.focus_distance = (at - eye).length - .10; cam.data.dof.aperture_fstop = .85
grouped(groups)
shoot_groups(out, W, H, SPP)
