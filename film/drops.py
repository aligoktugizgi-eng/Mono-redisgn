"""
Scene 4, resistance: liquid stands in beads on the sealed, glossy floor. One render, light strips on their own layers.
    python drops.py out.exr width height spp
"""
from studio import *
from groups import *

out, W, H, SPP = sys.argv[1], *(int(x) for x in sys.argv[2:5])
start(W, H, SPP, bounces=(12, 6, 10, 1), clamp=10)
rng = np.random.default_rng(31)
floor_ = Material("floor", Base_Color=(.0045, .0062, .0105), IOR=1.55)
r = floor_.maths("MULTIPLY_ADD", floor_.noise(2.2, 5, .6), .06, .018); floor_.link(r, floor_.main.inputs["Roughness"])
fine = floor_.bump(floor_.noise(70, 3, .55), .0012, .55); floor_.link(floor_.bump(floor_.noise(1.4, 2), .0022, 1.0, fine), floor_.main.inputs["Normal"])
plane("floor", 40, floor_.made)
liquid = Material("liquid", Base_Color=(.93, .96, 1.0), Roughness=0.0, IOR=1.36, Transmission_Weight=1.0)
liquid.link(liquid.node("VolumeAbsorption", {"Color": (.60, .74, .95, 1), "Density": 1.1}).outputs[0], liquid.tree.nodes["Material Output"].inputs["Volume"])


def bead(x, y, r, tall, seed):
    """A flattened cap with a steep, rounded foot; bigger ones are a little irregular."""
    g = np.random.default_rng(seed); rings, turns = 34, 96; a = np.linspace(0, 2 * np.pi, turns, endpoint=False)
    wob = 1 + sum(g.normal(0, .035 if r > .1 else .015) * np.cos(k * a + g.uniform(0, 6.28)) / k ** .6 for k in (2, 3, 4))
    s = np.linspace(0, 1, rings + 1)[1:] ** .7; q = 2.08; pts = [(x, y, tall)]
    for t in s:
        th = t * (math.pi / 2 + .22); rad = math.sin(min(th, math.pi / 2)) if th <= math.pi / 2 else math.cos(th - math.pi / 2); z = math.cos(th)
        z = math.copysign(abs(z) ** (2 / q), z) if z > 0 else z * .9; zz = tall * (z + .20) / 1.20
        for w, b in zip(wob, a): pts.append((x + r * rad * w * math.cos(b), y + r * rad * w * math.sin(b), max(zz, -.004)))
    faces = [(0, 1 + (i + 1) % turns, 1 + i)[::-1] for i in range(turns)]
    for k in range(rings - 1):
        o0, o1 = 1 + k * turns, 1 + (k + 1) * turns
        for i in range(turns): j = (i + 1) % turns; faces.append((o0 + i, o1 + i, o1 + j, o0 + j))
    mesh = bpy.data.meshes.new("bead"); mesh.from_pydata(pts, [], faces); mesh.update()
    for f in mesh.polygons: f.use_smooth = True
    return add("bead", mesh, liquid.made)


placed = []
sizes = [.21, .165, .15, .125, .115, .10, .10, .09, .085, .08, .08, .07, .07, .065, .06, .06, .055, .05, .05, .05] + list(np.clip(rng.gamma(2.0, .011, 210), .008, .045))
fixed = {0: (.13, -.02), 1: (-.50, .30), 2: (.62, .52)}
for i, r_ in enumerate(sizes):
    for _ in range(400):
        x, y = fixed.get(i, (rng.uniform(-1.5, 1.6), rng.uniform(-1.0, 2.4)))
        if all(math.hypot(x - a, y - b) > (r_ + c) * 1.12 for a, b, c in placed): placed.append((x, y, r_)); bead(x, y, r_, r_ * (.74 if r_ < .06 else .62 if r_ < .12 else .50), i); break

rig = empty("rig"); N = 36; groups = {}
for i in range(N):                                           # tubes running away from the camera: their mirror images glide across the floor and through every bead
    m = soft_strip(f"s{i:02d}", WHITE, 10); x = -7.0 + i * .4
    groups[f"s{i:02d}"] = [panel(f"s{i:02d}", (x, 13, 4.6 + .01 * (i % 2)), (0, 0, -1), (.8, 24), m, up=(0, 1, 0), parent=rig)]
m = glow("rim", (.40, .62, 1.0), 7); groups["rim"] = [panel("rim", (-5, 3, 1.6), (1, -.4, -.2), (2.5, .8), m)]
m = glow("back", (.16, .32, .85), .8, fades=True); groups["back"] = [panel("back", (0, 24, 2.2), (0, -1, 0), (30, 4.4), m)]
cam = camera(lens=90, f=1, focus=3)
eye, at = Vector((.18, -3.05, 1.02)), Vector((.06, .16, .03)); look(cam, eye, at)
cam.data.dof.focus_distance = (Vector((.13, -.12, .05)) - eye).length; cam.data.dof.aperture_fstop = .95
grouped(groups)
shoot_groups(out, W, H, SPP)
