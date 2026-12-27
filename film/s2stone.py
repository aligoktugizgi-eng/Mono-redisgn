"""
Scene 2, stone. mode "broken": a fresh fracture seen like a landscape. mode "deep": the same concrete, polished until it mirrors.
    python s2stone.py mode out.exr width height spp
"""
from studio import *
from groups import *

mode, out, W, H, SPP = sys.argv[1], sys.argv[2], *(int(x) for x in sys.argv[3:6])
start(W, H, SPP, bounces=(6, 3, 0, 3), clamp=10)
TEX = WORK / "tex"
h = np.load(TEX / f"{mode}-h.npy"); px = float(np.load(TEX / f"{mode}-px.npy")); K = 10.0      # one unit is 10 cm
rows, cols = h.shape
if mode == "broken":
    import cv2
    z = cv2.GaussianBlur(h, (0, 0), .7) * K
    x, y = (np.arange(cols) - cols / 2) * px * K, -(np.arange(rows) - rows / 2) * px * K
    m = Material("stone", Specular_IOR_Level=.42)
    uv = m.node("UVMap").outputs[0]; flip = m.vector("ADD", m.vector("MULTIPLY", uv, (1, -1, 1)), (0, 1, 0))
    colour = m.picture(TEX / "broken.png", vector=flip); r = m.picture(TEX / "broken-rough.png", colour=False, vector=flip)
    tint = m.vector("MULTIPLY", colour, (.62, .66, .74)); m.link(tint, m.main.inputs["Base Color"])
    m.link(m.maths("MULTIPLY_ADD", r, .75, .02), m.main.inputs["Roughness"])
    small = m.bump(m.noise(48, 6, .72), .016, 1.0); m.link(m.bump(m.noise(230, 4, .7), .0036, 1.0, small), m.main.inputs["Normal"])
    height_mesh("fracture", z, x, y, m.made)
    cam = camera(lens=60, f=1, focus=5)
    eye, at = Vector((-.65, -2.35, 4.1)), Vector((-.05, -.05, .30)); look(cam, eye, at)
    cam.data.dof.focus_distance = (at - eye).length - .05; cam.data.dof.aperture_fstop = .50
    N, spread, r0, wide, power = 26, 168, 7.0, .95, 26
    rim = ((1.2, 6.5, 1.5), (0, -1, -.17), (5, .6), (0.42, 0.62, 1.0), 30)
else:
    import cv2
    from scipy import ndimage as ndi
    m = Material("polished", Specular_IOR_Level=.5, IOR=1.5)
    uv = m.node("UVMap").outputs[0]; flip = uv
    size = (cols * px * K, rows * px * K)
    colour = m.picture(TEX / "deep.png", vector=flip)
    m.link(m.vector("MULTIPLY", colour, (.34, .365, .42)), m.main.inputs["Base Color"])
    # Relief only from pores: polishing leaves everything else flat. Gloss differs a little from stone to paste.
    pore = cv2.GaussianBlur(np.clip((-h - .0016) / .0016, 0, 1).astype(np.float32), (0, 0), .8); cv2.imwrite(str(TEX / "deep-pore.png"), (pore * 65535).astype(np.uint16))
    p = m.picture(TEX / "deep-pore.png", colour=False, vector=flip); r = m.picture(TEX / "deep-rough.png", colour=False, vector=flip)
    m.link(m.maths("MULTIPLY_ADD", p, .5, m.maths("MULTIPLY_ADD", r, .12, -.018), clamp=True), m.main.inputs["Roughness"])
    low = m.bump(m.noise(.9, 2), .0009); m.link(m.bump(m.maths("SUBTRACT", 1.0, p), .012, .9, low), m.main.inputs["Normal"])
    f = plane("floor", size, m.made); layer = f.data.uv_layers.new()
    for i, spot in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): layer.data[i].uv = spot
    cam = camera(lens=85, f=1, focus=5)
    eye, at = Vector((-.45, -3.0, 1.95)), Vector((.05, -.02, 0)); look(cam, eye, at)
    cam.data.dof.focus_distance = (at - eye).length - .05; cam.data.dof.aperture_fstop = .7
    N, spread, r0, wide, power = 40, 150, 9.0, .5, 10
    rim = ((-6.5, 2, 2.6), (1, -.3, -.35), (5, 1.2), (0.42, 0.62, 1.0), 7)
rig = empty("rig"); rig.rotation_euler = (0, 0, .16 if mode == "deep" else .5); groups = {}
for i in range(N):
    a = math.radians(-spread / 2 + spread * i / (N - 1))
    if mode == "deep":                                       # long lamps running away from the camera, side by side: their mirror images glide over the floor
        at_, n, size_ = (-1.3 + i * .19, 4.5, 5.0 + .01 * (i % 2)), (0, 0, -1), (.38, 14)
    else:
        at_, n, size_ = (r0 * math.sin(a), .6, .1 + r0 * math.cos(a)), (-math.sin(a), 0, -math.cos(a)), (r0 * math.radians(spread) / N * wide, 5)
    g = (soft_strip if mode == "deep" else glow)(f"s{i:02d}", WHITE, power); groups[f"s{i:02d}"] = [panel(f"s{i:02d}", at_, n, size_, g, up=(0, 1, 0), parent=rig)]
g = glow("rim", rim[3], rim[4]); groups["rim"] = [panel("rim", rim[0], rim[1], rim[2], g)]
grouped(groups)
shoot_groups(out, W, H, SPP)
