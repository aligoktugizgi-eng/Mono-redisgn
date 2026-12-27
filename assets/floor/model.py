"""
Geometry for the floor model, written as raw.glb for gltfpack (see README.md).
Run textures.py first: the broken corner is built from its height field.
"""
import json, struct
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
from textures import X, Z, H, CUT, R2, layout

HERE = Path(__file__).resolve().parent
UP = np.array([0, 1.0, 0]); OUT = np.array([1, 0, 1]) / R2; ALONG = np.array([1, 0, -1]) / R2
F = np.load(HERE / "fracture.npz"); SIZE = int(F["size"]); L = layout(SIZE); PPU = L["ppu"]
rng = np.random.default_rng(11)

# Sheets above the slab: corner cut, thickness, edge radius. Matches cuts, talls and pours in model.ts.
SHEETS = {"underlay": (0.22, 0.014, 0.004), "primer": (0.80, 0.034, 0.010), "coat-0": (1.00, 0.040, 0.006), "coat-1": (1.14, 0.052, 0.004), "coat-2": (1.28, 0.114, 0.020), "topcoat": (1.50, 0.060, 0.018)}

# ---------------------------------------------------------------- helpers
class Mesh:
    def __init__(self): self.p, self.n, self.uv, self.i, self.count = [], [], [], [], 0
    def add(self, p, n, uv, tri):
        p = np.asarray(p, float); n = np.broadcast_to(np.asarray(n, float), p.shape); tri = np.asarray(tri, int).reshape(-1, 3)
        # Make every triangle face the way its normals point.
        a, b, c = p[tri[:, 0]], p[tri[:, 1]], p[tri[:, 2]]; back = np.einsum("ij,ij->i", np.cross(b - a, c - a), n[tri].sum(1)) < 0
        tri = tri.copy(); tri[back] = tri[back][:, ::-1]
        self.p.append(p); self.n.append(n); self.uv.append(np.zeros((len(p), 2)) if uv is None else np.asarray(uv, float)); self.i.append(tri + self.count); self.count += len(p)
    def arrays(self): return np.concatenate(self.p), np.concatenate(self.n), np.concatenate(self.uv), np.concatenate(self.i)

def grid(rows, cols):
    i = np.arange(rows * cols).reshape(rows, cols); a, b, c, d = i[:-1, :-1], i[:-1, 1:], i[1:, :-1], i[1:, 1:]
    return np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([b, d, c], -1).reshape(-1, 3)])

def ears(q):
    """Ear clipping for a simple polygon."""
    q = np.asarray(q, float); area = np.sum(q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1]); left = list(range(len(q)))
    if area < 0: left.reverse()
    out = []; cross = lambda o, a, b: (a[..., 0] - o[..., 0]) * (b[..., 1] - o[..., 1]) - (a[..., 1] - o[..., 1]) * (b[..., 0] - o[..., 0])
    while len(left) > 3:
        best = None
        for k in range(len(left)):
            i, j, l = left[k - 1], left[k], left[(k + 1) % len(left)]; a, b, c = q[i], q[j], q[l]; turn = cross(a, b, c)
            if turn <= 1e-12:
                if abs(turn) <= 1e-12: best = (0, k, None); break
                continue
            r = q[[m for m in left if m not in (i, j, l)]]
            if ((cross(a, b, r) > 0) & (cross(b, c, r) > 0) & (cross(c, a, r) > 0)).any(): continue
            fat = turn / (((c - a) ** 2).sum() + ((b - a) ** 2).sum() + ((c - b) ** 2).sum())
            if best is None or fat > best[0]: best = (fat, k, (i, j, l))
            if fat > 0.12: break
        if best is None: break
        if best[2]: out.append(best[2])
        left.pop(best[1])
    if len(left) == 3: out.append(tuple(left))
    return np.array(out)

def noise1(n, width, seed):
    a = ndi.gaussian_filter1d(np.random.default_rng(seed).normal(size=n), width, mode="wrap"); return a / a.std()

# ---------------------------------------------------------------- broken corner
ROWS, COLS = 62, 116
fh, fpx, (fx, fy, fw, _) = F["h"], float(F["px"]), F["rect"]; LENGTH = CUT * R2; MARGIN = (fw * fpx - LENGTH) / 2
height = lambda u, v: ndi.map_coordinates(fh, [np.atleast_1d(v) / fpx - 0.5, (np.atleast_1d(u) + MARGIN) / fpx - 0.5], order=1, mode="nearest")
v_rows = np.linspace(0, H, ROWS); fine = np.arange(-MARGIN, LENGTH + MARGIN, fpx / 2)
start, stop = np.zeros(ROWS), np.zeros(ROWS)
for j, v in enumerate(v_rows):
    h = height(fine, np.full_like(fine, v))
    start[j] = fine[np.argmax(fine >= h)]                             # where the break meets the front face
    stop[j] = fine[len(fine) - 1 - np.argmax((LENGTH - fine)[::-1] >= h[::-1])]  # and the right face
start, stop = ndi.median_filter(start, 3), ndi.median_filter(stop, 3)

base = Mesh()
u = start[:, None] + (stop - start)[:, None] * np.linspace(0, 1, COLS); v = np.broadcast_to(v_rows[:, None], u.shape); h = height(u, v)
h[:, 0] = start; h[:, -1] = LENGTH - stop
rock = np.array([X - CUT, 0, Z]) + u[..., None] * ALONG + (H - v)[..., None] * UP + h[..., None] * OUT
rock[..., 0] = np.minimum(rock[..., 0], X); rock[..., 2] = np.minimum(rock[..., 2], Z)
base.add(rock.reshape(-1, 3), OUT, np.stack([(fx + (u + MARGIN) / fpx) / SIZE, (fy + v / fpx) / SIZE], -1).reshape(-1, 2), grid(ROWS, COLS))

# ---------------------------------------------------------------- sawn sides with worn edges
CORNER = 0.005
def side(name, corner, axis, normal, s0, s1, seed, broken=None):
    """One sawn face. broken = (which end, position of the break on every row from the top)."""
    corner, axis, normal = (np.array(a, float) for a in (corner, axis, normal)); x0, y0, _ = L[name]
    place = lambda s, y, inset=0.0: corner + np.multiply.outer(s, axis) + np.multiply.outer(np.asarray(y) - H, UP) - np.multiply.outer(np.broadcast_to(inset, np.shape(s)), normal)
    paint = lambda s, d: np.stack([(x0 + np.asarray(s) * PPU) / SIZE, (y0 + np.asarray(d) * PPU) / SIZE], -1)
    n = int((s1 - s0) / 0.014); s = np.linspace(s0, s1, n)
    worn = 0.0030 + 0.0011 * np.abs(noise1(n, 1.2, seed)); r = np.random.default_rng(seed)
    for c, w, d in zip(r.uniform(s0, s1, 13), r.uniform(0.008, 0.022, 13), r.uniform(0.003, 0.011, 13)): worn = worn + d * np.exp(-(((s - c) / w) ** 2))
    end = np.minimum(s - s0, s1 - s); worn = CORNER + (worn - CORNER) * np.clip(end / 0.05, 0, 1); at = {"end": None, "start": None}
    if broken: worn = worn * np.clip((s1 - s if broken[0] == "end" else s - s0) / 0.03, 0, 1)
    rim = np.stack([s, H - worn], -1)
    if broken is None: outline = np.concatenate([[[s0, 0], [s1, 0]], rim[::-1]])
    else:
        crack = np.stack([broken[1], H - v_rows], -1)[1:]   # below the top row, downwards
        outline = np.concatenate([[[s0, 0]], crack[::-1], rim[::-1]]) if broken[0] == "end" else np.concatenate([crack, [[s1, 0]], rim[::-1]])
    base.add(place(outline[:, 0], outline[:, 1]), normal, paint(outline[:, 0], H - outline[:, 1]), ears(outline))
    # The worn edge itself, mitred at the corners.
    slide = np.zeros(n)
    if not (broken and broken[0] == "start"): slide[0] = worn[0]
    if not (broken and broken[0] == "end"): slide[-1] = -worn[-1]
    lip = place(s + slide, np.full(n, H), worn); low = place(s, H - worn)
    tilt = (normal + UP * 0.9) / np.linalg.norm(normal + UP * 0.9)
    base.add(np.concatenate([lip, low]), tilt, np.concatenate([paint(s, -0.3 * worn), paint(s, worn)]), grid(2, n))
    return lip

front_end = 2 * X - CUT + start * R2; right_start = 0.51 - (Z + CUT - stop * R2)
back = side("back", (X, H, -Z), (-1, 0, 0), (0, 0, -1), 0, 2.4, 21)
left = side("left", (-X, H, -Z), (0, 0, 1), (-1, 0, 0), 0, 1.7, 22)
front = side("front", (-X, H, Z), (1, 0, 0), (0, 0, 1), 0, front_end[0], 23, ("end", front_end))
right = side("right", (X, H, 0.51), (0, 0, -1), (1, 0, 0), right_start[0], 0.51 + Z, 24, ("start", right_start))

top = Mesh(); ring = np.concatenate([back[:-1], left[:-1], front[:-1], rock[0], right[1:-1]])
tw, th, pad = (int(a) for a in F["top"]); te = 2 * X / (tw - 2 * pad)
top.add(ring, UP, np.stack([(pad + (ring[:, 0] + X) / te) / tw, (pad + (ring[:, 2] + Z) / te) / th], -1), ears(ring[:, [0, 2]]))

# ---------------------------------------------------------------- crumbs under the break
def ball(level):
    t = (1 + 5 ** 0.5) / 2; p = np.array([[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]], float)
    f = np.array([[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]])
    for _ in range(level):
        edges = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); e, back_ = np.unique(edges, axis=0, return_inverse=True); m = back_.reshape(3, -1) + len(p)
        p = np.concatenate([p, (p[e[:, 0]] + p[e[:, 1]]) / 2]); f = np.concatenate([np.stack([f[:, 0], m[0], m[2]], 1), np.stack([f[:, 1], m[1], m[0]], 1), np.stack([f[:, 2], m[2], m[1]], 1), m.T])
    return p / np.linalg.norm(p, axis=1, keepdims=True), f

unit, faces = ball(2); crumbs = Mesh()
for _ in range(30):
    planes = rng.normal(size=(11, 3)); planes /= np.linalg.norm(planes, axis=1, keepdims=True); off = rng.uniform(0.62, 0.95, 11)
    r = 1 / ((np.maximum(unit @ planes.T / off, 0) ** 12).sum(1) + 0.4) ** (1 / 12); size = 0.0045 * (1 / rng.random()) ** 0.62; size = min(size, 0.024)
    p = unit * r[:, None] * np.array([1, rng.uniform(0.55, 0.85), rng.uniform(0.7, 1)]) * size; turn, _ = np.linalg.qr(rng.normal(size=(3, 3))); flat = p @ turn; flat[:, 1] *= 0.8
    n = np.zeros_like(flat); a, b, c = (flat[faces[:, k]] for k in range(3)); fn = np.cross(b - a, c - a)
    for k in range(3): np.add.at(n, faces[:, k], fn)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    if (n * flat).sum() < 0: n = -n
    where = np.array([X - CUT / 2, 0, Z - CUT / 2]) + OUT * (0.05 + 0.26 * rng.random() ** 1.6) + ALONG * rng.normal(0, 0.17); where[1] = -flat[:, 1].min() - 0.0008
    x0, y0, long = L["back"]; at = np.array([x0 + rng.uniform(0.1, long - 0.1) * PPU, y0 + rng.uniform(0.08, H - 0.08) * PPU])
    crumbs.add(flat + where, n, (at + flat[:, [0, 2]] * PPU) / SIZE, faces)

# ---------------------------------------------------------------- hooked steel fibres
def tube(path, radius, sides=7):
    path = np.asarray(path); d = np.gradient(path, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); m = Mesh(); a = np.cross(d[0], [0.3, 1, 0.2]); a /= np.linalg.norm(a); P, N = [], []
    for p, t in zip(path, d):
        a = a - t * (a @ t); a /= np.linalg.norm(a); b = np.cross(t, a)
        for k in range(sides + 1):
            w = 2 * np.pi * k / sides; n = np.cos(w) * a + np.sin(w) * b; P.append(p + n * radius); N.append(n)
    m.add(P, N, None, grid(len(path), sides + 1)); tip = len(P) - sides - 1
    m.add(np.concatenate([[path[-1]], P[tip:-1]]), d[-1], None, [[0, 1 + k, 1 + (k + 1) % sides] for k in range(sides)]); return m

fibres = Mesh()
def fibre(origin, direction, side_way, length, hook):
    t = direction / np.linalg.norm(direction); s = side_way - t * (side_way @ t); s /= np.linalg.norm(s)
    steps = [np.linspace(-0.04, length, 6)]; pts = [origin + t * d for d in steps[0]]; bend = 0.011
    if hook:
        q = pts[-1]
        for angle, run in ((0.35, bend), (0.72, 0.017), (0.35, bend), (0.0, 0.020)): q = q + (t * np.cos(angle) + s * np.sin(angle)) * run; pts.append(q)
    p, n, uv, i = tube(pts, 0.0030).arrays(); fibres.add(p, n, uv, i)
spots = []
while len(spots) < 19:
    a, b = rng.uniform(0.07, LENGTH - 0.07), rng.uniform(0.05, H - 0.085)
    if any(np.hypot(a - c, b - d) < 0.074 for c, d in spots): continue
    spots.append((a, b)); o = np.array([X - CUT, 0, Z]) + a * ALONG + (H - b) * UP + height(a, b)[0] * OUT
    lie = rng.random() < 0.42; way = OUT * (0.22 if lie else rng.uniform(0.7, 1.2)) + ALONG * rng.normal(0, 0.75) + UP * rng.normal(0.02, 0.42)
    fibre(o, way, rng.normal(size=3), rng.uniform(0.05, 0.13) if lie else rng.uniform(0.03, 0.115), rng.random() < 0.72)

# ---------------------------------------------------------------- resin sheets
def sheet(cut, tall, r, round_=0.014):
    corners = np.array([[-X, -Z], [X, -Z], [X, Z - cut], [X - cut, Z], [-X, Z]]); n = len(corners); hub, way = [], []
    for k in range(n):
        a, b, c = corners[k - 1], corners[k], corners[(k + 1) % n]; e, f = (b - a) / np.linalg.norm(b - a), (c - b) / np.linalg.norm(c - b)
        n0, n1 = np.array([e[1], -e[0]]), np.array([f[1], -f[0]]); half = np.arccos(np.clip(n0 @ n1, -1, 1)) / 2; mid = (n0 + n1) / np.linalg.norm(n0 + n1); centre = b - mid * round_ / np.cos(half)
        for w in np.linspace(0, 1, 5): d = n0 * (1 - w) + n1 * w; hub.append(centre); way.append(d / np.linalg.norm(d))
    hub, way = np.array(hub), np.array(way); hub = np.concatenate([hub, hub[:1]]); way = np.concatenate([way, way[:1]]); foot = min(r * 0.5, 0.003)
    rings = [(foot * (1 - np.sin(a)), foot * (1 - np.cos(a)), -np.pi / 2 + a) for a in (np.pi / 4, np.pi / 2)] + [(0, tall - r, 0)] + [(r * (1 - np.cos(a)), tall - r + r * np.sin(a), a) for a in np.linspace(0, np.pi / 2, 8)[1:]]
    m = Mesh(); P = [np.stack([*(hub + way * (round_ - o)).T], -1) for o, _, _ in rings]
    m.add(np.concatenate([np.stack([q[:, 0], np.full(len(q), y), q[:, 1]], -1) for q, (_, y, _) in zip(P, rings)]), np.concatenate([np.stack([way[:, 0] * np.cos(a), np.full(len(way), np.sin(a)), way[:, 1] * np.cos(a)], -1) for _, _, a in rings]), None, grid(len(rings), len(way)))
    q = P[-1][:-1]; m.add(np.stack([q[:, 0], np.full(len(q), tall), q[:, 1]], -1), UP, None, [[0, k, k + 1] for k in range(1, len(q) - 1)]); return m
sheets = {name: sheet(*size) for name, size in SHEETS.items()}

# ---------------------------------------------------------------- quartz on the open step
grain = Mesh(); p, f = ball(0); planes = rng.normal(size=(9, 3)); planes /= np.linalg.norm(planes, axis=1, keepdims=True)
p = p * (1 / ((np.maximum(p @ planes.T / 0.8, 0) ** 8).sum(1) + 0.3) ** (1 / 8))[:, None]; grain.add(p, p / np.linalg.norm(p, axis=1, keepdims=True), None, f)
def scatter(cut0, cut1, y, count, r0, r1, gap, sink):
    """Grains between two diagonal cuts, none closer than gap."""
    found = []; cells = {}; tries = 0
    while len(found) < count and tries < count * 60:
        tries += 1; q = rng.uniform([X - cut1, Z - cut1], [X, Z]); e = (q[0] + q[1] - (X + Z - cut1)) / R2
        if not 0 < e < (cut1 - cut0) / R2 or min(X - q[0], Z - q[1]) < 0.004: continue
        r = r0 + (r1 - r0) * rng.random() ** 2; g = gap * r; key = tuple((q // 0.02).astype(int))
        if any(np.hypot(*(q - o[:2])) < g + gap * o[3] for dx in (-1, 0, 1) for dz in (-1, 0, 1) for o in cells.get((key[0] + dx, key[1] + dz), [])): continue
        o = (q[0], q[1], y + r * sink, r); cells.setdefault(key, []).append(o); found.append(o)
    return found
grains = scatter(1.145, 1.29, 0.090, 1250, 0.0044, 0.0088, 0.86, 0.30) + scatter(1.16, 1.285, 0.0985, 260, 0.0040, 0.0068, 1.6, 0.35) + scatter(1.03, 1.138, 0.040, 42, 0.0032, 0.0056, 1.4, 0.55)

# ---------------------------------------------------------------- glb
doc = dict(asset=dict(version="2.0"), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[], buffers=[{}]); blob = bytearray()
def store(a, kind, target, ctype):
    while len(blob) % 4: blob.append(0)
    doc["bufferViews"].append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes, target=target)); blob.extend(a.tobytes())
    entry = dict(bufferView=len(doc["bufferViews"]) - 1, componentType=ctype, count=len(a) if a.ndim > 1 else a.size, type=kind)
    if kind == "VEC3": entry.update(min=a.min(0).tolist(), max=a.max(0).tolist())
    doc["accessors"].append(entry); return len(doc["accessors"]) - 1
def mesh(name, m, uv=False):
    p, n, t, i = m.arrays(); attributes = dict(POSITION=store(p.astype("<f4"), "VEC3", 34962, 5126), NORMAL=store(n.astype("<f4"), "VEC3", 34962, 5126))
    if uv: attributes["TEXCOORD_0"] = store(t.astype("<f4"), "VEC2", 34962, 5126)
    doc["materials"].append(dict(name=name)); doc["meshes"].append(dict(name=name, primitives=[dict(attributes=attributes, indices=store(i.reshape(-1).astype("<u4"), "SCALAR", 34963, 5125), material=len(doc["materials"]) - 1)]))
    print(f"{name:10} {len(p):6} vertices {len(i):6} triangles"); return len(doc["meshes"]) - 1
def node(parent=None, **fields):
    doc["nodes"].append(fields); index = len(doc["nodes"]) - 1
    (doc["scenes"][0]["nodes"] if parent is None else doc["nodes"][parent].setdefault("children", [])).append(index); return index
node(name="sides", mesh=mesh("sides", base, uv=True)); node(name="crumbs", mesh=mesh("crumbs", crumbs, uv=True)); node(name="top", mesh=mesh("top", top, uv=True)); node(name="fibres", mesh=mesh("fibres", fibres))
for name, m in sheets.items(): node(name=name, mesh=mesh(name, m))
group = node(name="grains"); shape = mesh("grain", grain); q = rng.normal(size=(len(grains), 4)); q /= np.linalg.norm(q, axis=1, keepdims=True)
for (x, z, y, r), spin in zip(grains, q): node(group, mesh=shape, translation=[x, y, z], rotation=spin.tolist(), scale=(r * rng.uniform(0.75, 1.15, 3)).tolist())
print(f"{len(grains)} grains, {len(spots)} fibres")
while len(blob) % 4: blob.append(0)
doc["buffers"][0]["byteLength"] = len(blob); text = json.dumps(doc, separators=(",", ":")).encode(); text += b" " * (-len(text) % 4)
(HERE / "raw.glb").write_bytes(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(blob)) + struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(blob), 0x004E4942) + bytes(blob))
