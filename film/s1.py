"""
Scene 1, the opening: a dark hall, light lines overhead, the MONOBLOK sign on the far wall, all of it mirrored in the floor.
Every light line is its own layer. Writes the beauty layers from one camera.
    python s1.py out.exr width height spp dolly
"""
from studio import *
from groups import *
import logo

out, W, H, SPP = sys.argv[1], *(int(x) for x in sys.argv[2:5])
DOLLY = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0
MIRROR = "mirror" in sys.argv[6:]                            # only distances, seen through the floor: how reflections move
EMPTY = "empty" in sys.argv[6:]                              # the hall without the sign, longer, seen from just above the floor
start(W, H, SPP, bounces=(7, 6, 2, 2), clamp=10)
S = 79.0 if EMPTY else 31.0                                                     # distance to the far wall
B = 6.0                                                      # one bay

# --- materials
floor_ = Material("floor", Base_Color=(0.016, 0.018, 0.023), IOR=1.52)
place_ = floor_.vector("SCALE", floor_.where(), 1.0)
cloud = floor_.noise(0.55, 5, 0.62, place_)
fine = floor_.noise(7.0, 4, 0.6, place_)
rough = floor_.maths("MULTIPLY_ADD", cloud, 0.085, 0.006)
rough = floor_.maths("MULTIPLY_ADD", fine, 0.018, rough, clamp=True)
floor_.link(rough, floor_.main.inputs["Roughness"])
floor_.link(floor_.bump(floor_.noise(0.6, 2), 0.0011), floor_.main.inputs["Normal"])

wall_ = Material("wall", Base_Color=(0.030, 0.032, 0.036), Roughness=0.55)
wall_.link(wall_.bump(wall_.noise(2.4, 6, 0.6), 0.012), wall_.main.inputs["Normal"])
steel_ = Material("steel", Base_Color=(0.055, 0.058, 0.066), Metallic=0.85, Roughness=0.38)
steel_.link(steel_.bump(steel_.noise(9, 3), 0.002), steel_.main.inputs["Normal"])
dark_ = Material("dark", Base_Color=(0.012, 0.013, 0.015), Roughness=0.6)
letter_ = Material("letter", Base_Color=(0.62, 0.64, 0.68), Metallic=1.0, Roughness=0.24)
letter_.link(letter_.bump(letter_.noise(5, 2), 0.004), letter_.main.inputs["Normal"])

# --- the hall
f = plane("floor", (60, 240), floor_.made); f.location = (0, 60, 0)
box("back", (0, S + .3, 6), (40, .6, 12), wall_.made)
for x in (-1, 1):
    box("side", (x * 13.2, 45, 6), (.4, 190, 12), dark_.made)
    for k in range(-1, 14 if EMPTY else 6):                                   # H columns, each a web and two flanges
        y = k * B + 1.0
        for px, wide in ((0, .05), (-.26, .035), (.26, .035)):
            box("column", (x * 9.4 + px, y, 5), (wide, .5 if wide < .05 else .04, 10), steel_.made)
        box("web", (x * 9.4, y, 5), (.5, .035, 10), steel_.made)
        box("foot", (x * 9.4, y, .02), (.8, .8, .04), steel_.made)
    for z, r in ((8.15, .30), (7.35, .10), (7.1, .06)):      # ducts and pipes along the hall
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=r, depth=190, location=(x * (7.4 if r > .2 else 8.7), 60, z), rotation=(math.pi / 2, 0, 0))
        pipe = bpy.context.object; dress(pipe, steel_.made); pipe.data.shade_smooth()
for k in range(-1, 14 if EMPTY else 6):                      # roof beams
    y = k * B + 1.0
    box("beam", (0, y, 8.95), (26, .28, .05), steel_.made); box("beam", (0, y, 9.55), (26, .28, .05), steel_.made); box("beam", (0, y, 9.25), (26, .03, .6), steel_.made)
box("roof", (0, 45, 10.1), (40, 190, .2), dark_.made)

# --- the sign: ring emblem and wordmark, solid metal standing off the wall
WIDE = 17.6; k = WIDE / 400; zc = 4.2
sign = empty("sign", place=(0, S - .34, zc))
def solid(part, thick):
    curve = bpy.data.curves.new(part, "CURVE"); curve.dimensions, curve.fill_mode = "2D", "BOTH"
    for loop in logo.outline(part):
        s = curve.splines.new("POLY"); s.points.add(len(loop) - 1); s.use_cyclic_u = True
        for p, (a, b) in zip(s.points, loop): p.co = ((a - 200) * k, -(b - 51) * k, 0, 1)
    curve.extrude, curve.bevel_depth, curve.bevel_resolution = thick / 2, .012, 2
    item = bpy.data.objects.new(part, curve); bpy.context.scene.collection.objects.link(item)
    item.rotation_euler, item.parent = (math.pi / 2, 0, 0), sign; curve.materials.append(letter_.made); return item
signs = [] if EMPTY else [solid(p, .16) for p in ("outer", "middle", "inner", "word")]

# --- light
groups = {}
for i in range(20 if EMPTY else 9):                          # light lines across the hall, one in the middle of each half bay
    y = -2.0 + i * 4.1
    m = glow(f"s{i:02d}", (0.90, 0.95, 1.0), 26)
    line = panel(f"s{i:02d}", (0, y, 7.9), (0, 0, -1), (13.5, .11), m, up=(0, 1, 0), camera=True)
    groups[f"s{i:02d}"] = [line]
    box("housing", (0, y, 7.98), (13.7, .2, .12), dark_.made)
m = glow("wash", COOL, 40); groups["wash"] = [panel("wash", (0, S - 1.5, 9.0), (0, .55, -1), (20, .25), m, up=(0, 1, 0))]       # grazes the wall from above
m = glow("halo", (0.86, 0.93, 1.0), 9)                       # behind the letters, shining on the wall
halo = []
for part in () if EMPTY else ("outer", "middle", "inner", "word"):
    item = solid(part, .002); item.data.bevel_depth = 0; item.data.materials.clear(); item.data.materials.append(m)
    item.location = (0, .115, 0); item.visible_camera = False; halo.append(item)
if halo: groups["halo"] = halo
m = glow("face", (0.95, 0.975, 1.0), 3.2)                    # the letters light up themselves
faces = []
for part in () if EMPTY else ("outer", "middle", "inner", "word"):
    item = solid(part, .002); item.data.bevel_depth = 0; item.data.materials.clear(); item.data.materials.append(m)
    item.location = (0, -.095, 0); faces.append(item)
if faces: groups["face"] = faces
m = glow("floorglow", NAVY, .05); groups["ambient"] = [panel("ambient", (0, 14, 9.9), (0, 0, -1), (26, 50), m, up=(0, 1, 0))]

cam = camera(lens=30)
eye, SHIFT = (0, -8.0 + DOLLY, 1.7), -0.012
if EMPTY: eye, SHIFT = (0, -8.0 + DOLLY, 0.55), 0.035
look(cam, eye, (0, eye[1] + 10, eye[2])); cam.data.shift_y = SHIFT
if MIRROR:
    f.hide_render = True
    look(cam, (0, eye[1], -eye[2]), (0, eye[1] + 10, -eye[2])); cam.data.shift_y = -SHIFT
    bpy.context.scene.cycles.samples = 1
grouped(groups)
shoot_groups(out, W, H, SPP)
