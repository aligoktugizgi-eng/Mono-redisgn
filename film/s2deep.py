"""
Scene 2, the same concrete polished until it mirrors: a low camera glides over it, lamps slide through the floor.
Frame 0 is LEAD seconds before the cut, so the shot already moves inside the wipe.
    python s2deep.py folder first last step width height spp
"""
from studio import *

LEAD = 0.30
folder, frames, W, H, SPP = arguments()
start(W, H, SPP, threshold=0.02, bounces=(4, 3, 0, 1), clamp=10)
TEX = WORK / ("tex_new" if (WORK / "tex_new/deep-h.npy").exists() else "tex")
h = np.load(TEX / "deep-h.npy"); px = float(np.load(TEX / "deep-px.npy")); K = 10.0              # one unit is 10 cm
rows, cols = h.shape
wide, deep = cols * px * K, rows * px * K

m = Material("polished", Specular_IOR_Level=.5, IOR=1.52)
place = m.vector("MULTIPLY", m.where(), (1 / wide, 1 / deep, 0)); uv = m.vector("ADD", place, (.5, .5, 0))


def texture(name, colour):
    out = m.picture(TEX / name, colour=colour, vector=uv); out.node.extension = "MIRROR"; return out


# Relief only from pores: polishing leaves everything else flat. Gloss differs a little from stone to paste.
import cv2
if not (TEX / "deep-pore.png").exists():
    pore = cv2.GaussianBlur(np.clip((-h - .0016) / .0016, 0, 1).astype(np.float32), (0, 0), .8); cv2.imwrite(str(TEX / "deep-pore.png"), (pore * 65535).astype(np.uint16))
m.link(m.vector("MULTIPLY", texture("deep.png", True), (.40, .43, .50)), m.main.inputs["Base Color"])
p, r = texture("deep-pore.png", False), texture("deep-rough.png", False)
m.link(m.maths("MULTIPLY_ADD", p, .5, m.maths("MULTIPLY_ADD", r, .05, .004), clamp=True), m.main.inputs["Roughness"])
low = m.bump(m.noise(1.1, 2), .0012); m.link(m.bump(m.maths("SUBTRACT", 1.0, p), .012, .9, low), m.main.inputs["Normal"])
plane("floor", (40, 40), m.made)

rig = empty("rig"); rig.rotation_euler.z = math.radians(-24)
tube, halo = glow("tube", WHITE, 60, soft=.5), glow("halo", (.50, .72, 1.0), 3.8, soft=.5, thin=True)       # a bright core in a soft, cooler glow
for i, x in enumerate((-9.0, -5.2, -1.62, 2.2)):
    for name, wide, high, m_ in (("tube", .052, 3.1, tube), ("halo", .63, 3.12, halo)):
        t = panel(f"{name}{i}", (x, 17.0, high), (0, 0, -1), (wide, 44), m_, up=(0, 1, 0), parent=rig); t.visible_diffuse = False      # crisp: it shows in the floor only
key = panel("key", (-1.9, 2.3, 2.3), (.62, -.55, -.75), (1.6, 1.2), glow("key", COOL, 17)); key.visible_glossy = False                            # lights the stones, without a veil on the gloss
haze_ = panel("haze", (0, 26, 2.2), (0, -1, 0), (60, 7), glow("haze", (.20, .42, 1.0), .030), up=(0, 0, 1))
cam = camera(lens=58, f=1.15, focus=3)


def animate(t, f):
    u = f / FPS - LEAD
    eye, at = Vector((-.62 + .36 * u, -2.75 + .13 * u, 1.02)), Vector((.02 + .30 * u, .10 + .13 * u, 0))
    look(cam, eye, at); cam.data.dof.focus_distance = (at - eye).length - .10
    rig.location = (.45 - .62 * u, 0, 0)


shoot(folder, frames, animate)
