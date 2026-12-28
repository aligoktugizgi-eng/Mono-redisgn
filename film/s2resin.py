"""
Scene 2, resin: a thick, glossy front flows over a bed of broadcast quartz in slow motion.
    python s2resin.py folder first last step width height spp
"""
from studio import *
from scipy import ndimage as ndi

folder, frames, W, H, SPP = arguments()
start(W, H, SPP, threshold=0.02, bounces=(6, 6, 0, 2), clamp=8)
rng = np.random.default_rng(12)


# --- quartz: one mesh, every grain a crushed stone with its own tone
def crushed(n):
    shape = bmesh.new(); bmesh.ops.create_icosphere(shape, subdivisions=1, radius=1); base = np.array([v.co[:] for v in shape.verts]); tri = np.array([[v.index for v in f.verts] for f in shape.faces]); shape.free()
    out = []
    for _ in range(n):
        p = base.copy()
        for _ in range(7):                                  # cut flat faces into the ball
            d = rng.normal(size=3); d /= np.linalg.norm(d); k = rng.uniform(.45, .85); over = p @ d - k; p -= np.clip(over, 0, None)[:, None] * d
        out.append(p * rng.uniform(.75, 1.15, 3))
    return np.array(out), tri


shapes, tri = crushed(24)
def bed(x0, x1, y0, y1, size, layers=2):
    pts = []
    for l in range(layers):
        step = size * (1.55 if l == 0 else 2.1); gx, gy = np.meshgrid(np.arange(x0, x1, step), np.arange(y0, y1, step * .87)); gx = gx + (np.arange(gx.shape[0]) % 2)[:, None] * step / 2
        p = np.stack([gx.ravel(), gy.ravel(), np.full(gx.size, size * (.35 + l * .95))], 1); p += rng.normal(size=p.shape) * size * (.38, .38, .22)
        if l: p = p[rng.random(len(p)) < .55]
        pts.append(p)
    c = np.concatenate(pts); n = len(c); r = size * np.clip(rng.lognormal(0, .26, n), .5, 1.9)
    q = rng.normal(size=(n, 4)); q /= np.linalg.norm(q, axis=1, keepdims=True); w, x, y, z = q.T
    R = np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], 1).reshape(n, 3, 3)
    v = np.einsum("nij,nkj->nki", R, shapes[rng.integers(0, len(shapes), n)]) * r[:, None, None] + c[:, None]
    f = (tri[None] + (np.arange(n) * v.shape[1])[:, None, None]).reshape(-1, 3)
    mesh = bpy.data.meshes.new("quartz"); mesh.vertices.add(v.size // 3); mesh.vertices.foreach_set("co", v.astype(np.float32).ravel())
    mesh.loops.add(f.size); mesh.loops.foreach_set("vertex_index", f.astype(np.int32).ravel()); mesh.polygons.add(len(f)); mesh.polygons.foreach_set("loop_start", np.arange(0, f.size, 3, dtype=np.int32)); mesh.update(calc_edges=True)
    tone = mesh.attributes.new("tone", "FLOAT", "POINT"); tone.data.foreach_set("value", np.repeat(rng.random(n), v.shape[1]).astype(np.float32))
    print("grains", n); return mesh


grain = Material("grain", Roughness=.22, IOR=1.55)
pick = grain.node("Attribute", attribute_name="tone").outputs["Fac"]
grain.link(grain.ramp(pick, ((0.0, .012), (.40, .035), (.66, .085), (.84, .20), (.95, .46)), constant=True), grain.main.inputs["Base Color"])
SIZE = .0105
add("quartz", bed(-1.15, 1.25, -.95, 1.45, SIZE), grain.made)
under = Material("under", Base_Color=(.004, .005, .008), Roughness=.35); plane("under", 12, under.made, z=0)

# --- resin: when the front reaches a point is one smooth map, so the front moves in tongues and never jumps
NX, NY = 820, 720
x, y = np.linspace(-1.25, 1.35, NX), np.linspace(-1.0, 1.5, NY); X, Y = np.meshgrid(x, y)
def smooth_noise(cells, seed): r = np.random.default_rng(seed).normal(size=(cells + 4, cells + 4)); return ndi.zoom(r, (NY / (cells + 1), NX / (cells + 1)), order=3)[int(NY * 1 / (cells + 1)):][:NY, int(NX * 1 / (cells + 1)):][:, :NX]
def fit(a): return a[:NY, :NX] if a.shape[0] >= NY and a.shape[1] >= NX else np.pad(a, ((0, max(0, NY - a.shape[0])), (0, max(0, NX - a.shape[1]))), mode="edge")[:NY, :NX]
turn = math.radians(24); lead = X * math.cos(turn) - Y * math.sin(turn)
arrive = lead + .115 * fit(smooth_noise(4, 3)) + .040 * fit(smooth_noise(9, 5)) + .010 * fit(smooth_noise(22, 7))
gy, gx = np.gradient(arrive, y, x); steep = np.sqrt(gx ** 2 + gy ** 2 + .05)
long_, mid_ = fit(smooth_noise(5, 21)), fit(smooth_noise(12, 23))
THICK, NOSE = .060, .085
navy = Material("resin", Base_Color=(.0030, .0048, .0092), Roughness=.018, IOR=1.55)
sheet_ = height_mesh("resin", np.full((NY, NX), -.02), x, y, navy.made, uv=False)
co = np.empty(NX * NY * 3, np.float32); sheet_.data.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
def pour(at):
    d = (at - arrive) / steep                               # distance behind the front
    u = np.clip(d / NOSE, 0, 1); h = THICK * np.sqrt(np.clip(1 - (1 - u) ** 2.2, 0, 1))
    h = h * (1 + .13 * np.exp(-((d - 1.7 * NOSE) / (1.0 * NOSE)) ** 2)) + (d > 0) * np.clip(d / .3, 0, 1) * (.0030 * long_ + .0011 * mid_) * np.exp(-np.clip(d, 0, None) * .8)
    z = np.where(d > -.012, h + SIZE * .55 - .020 * np.exp(-np.clip(d + .012, 0, None) / .006), -.02)
    co[:, 2] = z.ravel(); return co.ravel()
flow = lambda u: pour(-.42 + .30 * u - .004 * u * u)        # the front enters as the shot begins

# --- light
rig = empty("rig")
def lamp(name, at, to, size, colour, power, up=(0, 0, 1)): return panel(name, at, Vector(to) - Vector(at), size, glow(name, colour, power, soft=.0), up=up, parent=rig)
for i, (px, w, p) in enumerate(((-3.4, .09, 9), (-1.2, .12, 11), (1.3, .08, 9), (3.6, .11, 7))): lamp(f"tube{i}", (px, 5.0, 2.9), (px * .9, 3.0, 0), (w, 7), WHITE, p, up=(0, 1, 0))
lamp("far", (0, 8, 1.7), (0, 0, .2), (12, .34), (.12, .22, .52), .42)
lamp("rake", (4.5, 1.0, .85), (0, 0, 0), (1.0, .5), COOL, 95)
cam = camera(lens=90, f=1, focus=2)

def animate(t, f):
    u = (f - 0) / FPS
    if not SHUTTER: sheet_.data.vertices.foreach_set("co", flow(u)); sheet_.data.update()
    eye = Vector((.10 - .035 * u, -1.92 + .03 * u, .66 - .012 * u)); at = Vector((.08 - .01 * u, .06, .02)); look(cam, eye, at)
    cam.data.dof.focus_distance = (Vector((.05, -.10, .03)) - eye).length; cam.data.dof.aperture_fstop = 1.25
    rig.location.x = -.30 + .16 * u

shoot(folder, frames, animate, shape=(sheet_, flow))
