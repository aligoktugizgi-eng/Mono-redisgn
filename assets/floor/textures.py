"""
Surfaces for the floor model.

Concrete is one 3D packing of aggregate that every face of the slab slices through.
Stones therefore continue around each corner, as they do in a real sawn sample.
What fills them is real: scans of concrete, granite, marble and basalt from Poly Haven and ambientCG.
Both give them away under CC0, for any use. They are fetched once and kept in scans/, which is not in git.

    python textures.py          writes public/textures/floor-*.webp and fracture.npz (for model.py)
    python textures.py 0.33     quick look at a third of the size
    python textures.py 1.5 <folder> coating    only the pictures of the coating, or with "foil" only the plastic foil
"""
import io, json, sys, time, urllib.request, zipfile
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

HERE = Path(__file__).resolve().parent
SCALE = float(sys.argv[1]) if len(sys.argv) > 1 and __name__ == "__main__" else 1.5
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 and __name__ == "__main__" else HERE.parents[1] / "public" / "textures"

# Half width, half depth, height and corner cut of the slab. Same units as the web model.
X, Z, H, CUT = 1.2, 0.85, 0.44, 0.5
R2 = np.sqrt(2.0)

# ---------------------------------------------------------------- noise
_tables = {}
def value_noise(p, freq, seed):
    n = 48
    t = _tables.get(seed)
    if t is None:
        t = _tables[seed] = np.random.default_rng(1000 + seed).random((n, n, n)).astype(np.float32)
    q = p.reshape(-1, 3).astype(np.float64) * freq + seed * 7.31
    i = np.floor(q); f = q - i
    q = i + f * f * f * (f * (f * 6 - 15) + 10)
    return ndi.map_coordinates(t, q.T % n, order=1, mode="grid-wrap").reshape(p.shape[:-1])

def fbm(p, freq, octaves=4, gain=0.5, seed=0):
    out = 0.0; amp = 1.0; total = 0.0
    for o in range(octaves):
        out = out + amp * (value_noise(p, freq * 2.03 ** o, seed + o) - 0.5)
        total += amp; amp *= gain
    return out / total * 2  # about -1..1

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

# ---------------------------------------------------------------- real surfaces
Image.MAX_IMAGE_PIXELS = None
SCANS = HERE / "scans"
_haven = "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/8k/granular_concrete/granular_concrete_%s_8k.jpg"
_acg = "https://ambientcg.com/get?file=%s_2K-JPG.zip"
# Where each scan comes from, and how many metres of the model it covers. The model is an enlarged sample, so stones are coarser here.
SOURCES = {
    "paste": (_haven % "diff", 3.0), "pasteheight": (_haven % "disp", 3.0),
    "granite": (_acg % "Granite002A", 0.80), "rose": (_acg % "Granite001A", 0.80), "umber": (_acg % "Granite006A", 0.80), "fine": (_acg % "Granite005A", 0.70),
    "marble": (_acg % "Marble012", 0.75), "black": (_acg % "Marble006", 0.60), "basalt": (_acg % "Rock050", 0.45), "foil": (_acg % "Foil003", 1.6),
}
_scans = {}
def broad(a, wide):
    """The slow drift in a tile: what is left after a blur of this share of its width. Worked out small, because it is smooth."""
    n = len(a); small = np.asarray(Image.fromarray(a).resize((256, 256), Image.Resampling.BOX)); pad = 64
    small = np.pad(ndi.gaussian_filter(small, wide * 256, mode="wrap"), pad, mode="wrap"); at = (np.arange(n) + 0.5) / n * 256 - 0.5 + pad
    i = np.floor(at).astype(int); f = (at - i).astype(np.float32); rows = small[i] * (1 - f[:, None]) + small[i + 1] * f[:, None]
    return rows[:, i] * (1 - f) + rows[:, i + 1] * f

def fetch(name):
    """The file of a scan. Comes from its maker the first time."""
    url, file = SOURCES[name][0], SCANS / f"{name}.jpg"
    if not file.exists():
        SCANS.mkdir(exist_ok=True)
        data = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})).read()
        if url.endswith("zip"):
            box = zipfile.ZipFile(io.BytesIO(data)); data = box.read(next(f for f in box.namelist() if f.endswith("_NormalGL.jpg" if name == "foil" else "_Color.jpg")))
        file.write_bytes(data)
    return file

def to_linear(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def scan(name, px):
    """A scan, made to fit pixels of this size: colour around a mean of 1, without the shades that are larger than a stone."""
    tile = SOURCES[name][1]; n = max(16, min(4096, round(tile / px * 1.1)))
    if (name, n) in _scans: return _scans[name, n]
    image = Image.open(fetch(name))
    if name.endswith("height"):
        a = np.asarray(image.convert("F").resize((n, n), Image.Resampling.BOX), np.float32) / 255
        a = a - broad(a, 0.03 / tile)
    else:
        a = to_linear(np.asarray(image.convert("RGB").resize((min(4096, max(n, 512)),) * 2, Image.Resampling.BOX), np.float32) / 255)
        if len(a) != n: a = np.stack([np.asarray(Image.fromarray(a[..., c]).resize((n, n), Image.Resampling.BOX)) for c in range(3)], -1)
        light = np.maximum(a @ np.array([0.2126, 0.7152, 0.0722], np.float32), 1e-4); hue = a / light[..., None]
        calm = lambda b: b / broad(b.astype(np.float32), 0.06 / tile)
        # Colour is kept, but held back, so that the floor stays grey.
        a = calm(light)[..., None] * (1 + 0.45 * (np.stack([calm(hue[..., c]) for c in range(3)], -1) - 1))
    _scans[name, n] = a.astype(np.float32)
    return _scans[name, n]

def look(name, uv, px):
    """The scan at places given in metres."""
    a = scan(name, px); at = (uv[:, ::-1] / SOURCES[name][1] * len(a)).T
    layer = lambda b: ndi.map_coordinates(b, at, order=1, mode="grid-wrap")
    return layer(a) if a.ndim == 2 else np.stack([layer(a[..., c]) for c in range(3)], -1)

# ---------------------------------------------------------------- aggregate
def plane_distance(c):
    """Distance from each centre to the nearest visible face."""
    d = np.stack([abs(c[:, 0] - X), abs(c[:, 0] + X), abs(c[:, 2] - Z), abs(c[:, 2] + Z), abs(c[:, 1] - H)], 1)
    broken = abs(c[:, 0] + c[:, 2] - (X + Z - CUT)) / R2
    broken = np.where((c[:, 0] > X - CUT - 0.1) & (c[:, 2] > Z - CUT - 0.1), np.maximum(broken - 0.08, 0), 9)
    return np.minimum(d.min(1), broken)

def pack(seed=5):
    rng = np.random.default_rng(seed)
    # Radius range and share of the volume, after a Fuller grading curve.
    classes = [(0.044, 0.058, 0.085), (0.031, 0.043, 0.10), (0.022, 0.030, 0.10), (0.0155, 0.0215, 0.09), (0.0108, 0.0152, 0.08), (0.0072, 0.0106, 0.07)]
    C = np.zeros((0, 3)); R = np.zeros(0)
    lo = np.array([-X - 0.06, -0.06, -Z - 0.06]); hi = np.array([X + 0.06, H + 0.06, Z + 0.06]); volume = np.prod(hi - lo)
    for r0, r1, share in classes:
        mean = 4 / 3 * np.pi * ((r0 + r1) / 2) ** 3 * 0.62
        wanted = share * volume / mean
        c = rng.uniform(lo, hi, (int(wanted * 7), 3)); r = rng.uniform(r0, r1, len(c))
        near = plane_distance(c) < r * 1.05
        fraction = near.mean(); c, r = c[near], r[near]
        if len(C):
            tree = cKDTree(C); clash = np.zeros(len(c), bool)
            for i, hits in enumerate(tree.query_ball_point(c, r * 0.86 + R.max() * 0.86)):
                if hits and (np.linalg.norm(C[hits] - c[i], axis=1) < (R[hits] + r[i]) * 0.86).any(): clash[i] = True
            c, r = c[~clash], r[~clash]
        alive = np.ones(len(c), bool)
        pairs = cKDTree(c).query_pairs(2 * r1 * 0.86, output_type="ndarray")
        gap = np.linalg.norm(c[pairs[:, 0]] - c[pairs[:, 1]], axis=1) < (r[pairs[:, 0]] + r[pairs[:, 1]]) * 0.86
        for a, b in pairs[gap][np.argsort(pairs[gap][:, 0], kind="stable")]:
            if alive[a] and alive[b]: alive[b] = False
        keep = np.flatnonzero(alive)[: int(wanted * fraction)]
        C = np.concatenate([C, c[keep]]); R = np.concatenate([R, r[keep]])
    n = len(C)
    normals = rng.normal(size=(n, 15, 3)); normals /= np.linalg.norm(normals, axis=2, keepdims=True)
    # Crushed rock is a little flat and long, never a ball.
    stretch = np.stack([np.ones(n), rng.uniform(0.62, 0.98, n), rng.uniform(0.72, 1.0, n)], 1)
    q, _ = np.linalg.qr(rng.normal(size=(n, 3, 3)))
    offsets = rng.uniform(0.70, 1.02, (n, 15))
    sharp = rng.uniform(9, 20, n)
    kinds = rng.choice(8, n, p=[0.30, 0.20, 0.18, 0.08, 0.09, 0.04, 0.04, 0.07])
    return dict(C=C, R=R, N=normals, S=stretch, Q=q, D=offsets, K=sharp, kind=kinds, tone=rng.uniform(0.82, 1.16, n), warm=np.clip(rng.normal(0.25, 0.8, n), -0.35, 2), off=rng.uniform(-9, 9, (n, 3)), state=rng.random(n))

def stone_field(st, i, p):
    """Below 1 inside stone i. p has shape (..., 3)."""
    q = (p - st["C"][i]) @ st["Q"][i] / (st["R"][i] * st["S"][i])
    k = st["K"][i]
    f = np.maximum(q @ st["N"][i].T / st["D"][i], 0) ** k
    f = f.sum(-1) ** (1 / k)
    f = f + 0.085 * fbm(p + st["off"][i], 0.9 / st["R"][i], 3, 0.55, 3)
    # Broken round where a tip would reach too far: faces look for a stone within 1.15 of its radius.
    return np.maximum(f, 1 + 3 * (np.linalg.norm(p - st["C"][i], axis=-1) / st["R"][i] - 1.1))

# Linear reflectance. Neutral on purpose: greys, basalt, a little beige, no blue.
ROCK = np.array([[0.300, 0.300, 0.298], [0.430, 0.424, 0.410], [0.158, 0.158, 0.157], [0.068, 0.068, 0.067], [0.400, 0.368, 0.318], [0.215, 0.180, 0.148], [0.600, 0.596, 0.580], [0.330, 0.326, 0.320]])

# Which scan fills each of them, and how much of its contrast shows.
FILL = [("marble", 0.9), ("fine", 1.0), ("black", 0.22), ("basalt", 0.7), ("rose", 0.55), ("umber", 0.6), ("marble", 0.5), ("granite", 0.5)]
def mineral(st, ids, p, uv, px):
    """Colour and gloss of rock. Every stone is cut from another place of its scan, and turned."""
    kind = st["kind"][ids]; rgb = ROCK[kind] * st["tone"][ids][:, None]
    rgb *= 1 + st["warm"][ids][:, None] * np.array([0.022, 0.004, -0.026])
    turn = st["off"][ids, 2] * 9; c, s = np.cos(turn), np.sin(turn); own = st["off"][ids, :2]
    at = np.stack([uv[:, 0] * c - uv[:, 1] * s, uv[:, 0] * s + uv[:, 1] * c], -1) + own
    shade = np.ones((len(ids), 3))
    for k, (name, much) in enumerate(FILL):
        on = kind == k
        if on.any(): shade[on] = np.clip(1 + much * (look(name, at[on], px) - 1), 0.12, 2.8)
    # Shades that drift through a stone, evaluated in 3D so that they follow every cut.
    drift = fbm(p + st["off"][ids], 20, 3, 0.55, 11); shade *= (1 + 0.16 * drift)[:, None]
    rough = np.select([kind == 3, kind == 7, np.isin(kind, [1, 6])], [0.34, 0.36, 0.40], 0.44) + 0.10 * drift + 0.10 * (shade[:, 1] - 1)
    grey = shade @ np.array([0.2126, 0.7152, 0.0722])
    return rgb * (grey[:, None] + 0.6 * (shade - grey[:, None])), np.clip(rough, 0.22, 0.75)

def mortar(p, seed, uv, px, broken=False):
    """Cement paste with its sand and pebbles, from the scan. Returns colour, roughness and fine relief."""
    rng = np.random.default_rng(seed); at = uv + rng.uniform(0, 3, 2)
    real = look("paste", at, px); high = look("pasteheight", at, px)
    paste = 0.235 * (1 + 0.16 * fbm(p, 5, 5, 0.55, 53))
    rgb = paste[:, None] * np.clip(1 + 1.25 * (real - 1), 0.1, 3) * np.array([1.0, 0.996, 0.985])
    pebble = smooth(0.0, 0.05, high)
    rough = 0.68 + 0.08 * fbm(p, 40, 3, 0.5, 61) - 0.20 * pebble
    return rgb, rough, high * (0.030 if broken else 0.0055)

def voids(rng, area, lo, hi):
    """Trapped air: mostly pin holes, a few large bubbles."""
    n = int(area * 420); r = np.clip(rng.gamma(1.5, 0.0017, n) + 0.0011, 0, 0.013)
    return rng.uniform(lo, hi, (n, 2)), r

# ---------------------------------------------------------------- flat faces
def flat_face(args):
    st, name, origin, du, dv, nu, nv, seed, ground = args
    g = np.stack(np.meshgrid(np.arange(nv) + 0.5, np.arange(nu) + 0.5, indexing="ij"), -1)
    p = origin + g[..., 1:2] * du + g[..., 0:1] * dv
    normal = np.cross(du, dv); normal /= np.linalg.norm(normal); px = np.linalg.norm(du)
    f1 = np.full((nv, nu), 9.0); f2 = np.full((nv, nu), 9.0); who = np.full((nv, nu), -1)
    rel = st["C"] - origin; off = rel @ normal
    cu, cv = rel @ du / px ** 2, rel @ dv / np.dot(dv, dv)
    for i in np.flatnonzero(abs(off) < st["R"] * 1.15):
        reach = st["R"][i] * 1.18 / px
        a0, a1 = max(0, int(cv[i] - reach)), min(nv, int(cv[i] + reach) + 2); b0, b1 = max(0, int(cu[i] - reach)), min(nu, int(cu[i] + reach) + 2)
        if a0 >= a1 or b0 >= b1: continue
        f = stone_field(st, i, p[a0:a1, b0:b1])
        w1, w2, ww = f1[a0:a1, b0:b1], f2[a0:a1, b0:b1], who[a0:a1, b0:b1]
        closer = f < w1
        w2[:] = np.where(closer, w1, np.minimum(w2, f)); w1[:] = np.where(closer, f, w1); ww[closer] = i
    radius = np.where(who >= 0, st["R"][who], 1.0)
    # Distance into the stone, keeping a seam of paste between neighbours.
    inside = np.minimum(1 - f1, (f2 - f1) * 0.5 - 0.0012 / radius) * radius
    if ground == "deep":
        inside = inside - 0.0012  # polished right through the paste: every stone shows
    elif ground:
        # The prepared top is ground: stones show where the paste has been taken off.
        cover = fbm(p, 2.6, 4, 0.55, 71) + 0.55 * fbm(p, 16, 3, 0.5, 73)
        inside = inside - 0.003 - smooth(-0.50, 0.42, cover) * 0.030
    mask = smooth(-0.0007, 0.0007, inside)
    flat = p.reshape(-1, 3); uv = (g[..., ::-1] * px).reshape(-1, 2)
    rgb, rough, relief = mortar(flat, seed, uv, px)
    if ground and ground != "deep":
        calm = rgb.mean(0); rgb = calm + (rgb - calm) * 0.62
    rgb = rgb.reshape(nv, nu, 3); rough = rough.reshape(nv, nu); relief = relief.reshape(nv, nu)
    on = mask > 0; m_rgb, m_rough = mineral(st, who[on], p[on], uv.reshape(nv, nu, 2)[on], px)
    rgb[on] = rgb[on] * (1 - mask[on][:, None]) + m_rgb * mask[on][:, None]
    rough[on] = rough[on] * (1 - mask[on]) + m_rough * mask[on]
    relief[on] = relief[on] * (1 - mask[on]) + 0.0007 * mask[on]
    # A thin dark seam where paste meets stone.
    seam = np.exp(-(inside / 0.0011) ** 2) * (who >= 0) * (0.45 + 0.55 * value_noise(p, 60, 79))
    rgb *= (1 - 0.42 * seam)[..., None]; relief -= 0.0004 * seam
    # Air voids cut open by the saw.
    rng = np.random.default_rng(seed + 5); area = nu * nv * px * px
    at, r = voids(rng, area * (0.8 if ground else 1), [0, 0], [nu, nv])
    for (x, y), rr in zip(at, r):
        if mask[min(nv - 1, int(y)), min(nu - 1, int(x))] > 0.5: continue
        k = rr / px; m = int(k) + 3
        a0, a1, b0, b1 = max(0, int(y) - m), min(nv, int(y) + m + 1), max(0, int(x) - m), min(nu, int(x) + m + 1)
        yy, xx = np.mgrid[a0:a1, b0:b1]
        d = np.hypot(xx + 0.5 - x, yy + 0.5 - y) * px * (1 + 0.10 * np.sin(3 * np.arctan2(yy - y, xx - x) + x))
        hole = smooth(0.0006, -0.0006, d - rr); depth = np.sqrt(np.clip(rr * rr - d * d, 0, None))
        rgb[a0:a1, b0:b1] *= (1 - hole * (0.40 + 0.42 * np.clip(depth / 0.006, 0, 1)))[..., None]
        relief[a0:a1, b0:b1] -= depth * 0.85 * hole; rough[a0:a1, b0:b1] += 0.2 * hole
    u = g[..., 1] * px; v = g[..., 0] * px
    if ground:
        # Overlapping passes of the grinding head, plus faint traffic marks.
        swirl = np.zeros((nv, nu))
        for _ in range(34):
            cx, cy = rng.uniform(-0.2, u.max() + 0.2), rng.uniform(-0.2, v.max() + 0.2); rad = np.hypot(u - cx, v - cy)
            swirl += np.exp(-((rad - rng.uniform(0.16, 0.30)) / 0.055) ** 2) * np.sin(rad * rng.uniform(900, 1500)) * rng.uniform(0.3, 1)
        rough += 0.030 * swirl + 0.06 * fbm(p, 7, 3, 0.5, 83); relief += 0.000028 * swirl
        rgb *= (1 + 0.24 * fbm(p, 1.7, 5, 0.55, 89) + 0.10 * fbm(p, 8, 4, 0.6, 137) + 0.014 * swirl)[..., None]
    else:
        # Long shallow arcs left by the diamond blade.
        cx, cy = u.max() * rng.uniform(0.2, 0.8), -rng.uniform(2.2, 3.2); rad = np.hypot(u - cx, v - cy)
        line = np.interp(rad * 520 % 4096, np.arange(4097), np.append(ndi.gaussian_filter1d(rng.normal(size=4096), 0.8, mode="wrap"), 0))
        arc = line * (0.5 + 0.5 * value_noise(np.stack([rad * 3, 0 * rad, 0 * rad], -1), 4, 97))
        relief += 0.000045 * arc; rough += 0.028 * arc; rgb *= (1 + 0.020 * arc)[..., None]
        rgb *= (1 + 0.09 * fbm(p, 2.4, 4, 0.5, 101))[..., None]
        soak = smooth(0.022, 0.006, (H - p[..., 1]) - 0.010 * fbm(p, 14, 4, 0.6, 131))
        rgb *= (1 - 0.34 * soak * (1 - 0.6 * mask))[..., None]; rough -= 0.10 * soak
        # Cut ends of steel fibres catch the light.
        for _ in range(int(area * 46)):
            x, y = rng.uniform(4, nu - 4), rng.uniform(4, nv - 4); a = rng.uniform(0, np.pi); long = 0.0026 + rng.random() ** 7 * 0.046; dull = rng.uniform(0.55, 1.0); m = int((long + 0.006) / px) + 2
            a0, a1, b0, b1 = max(0, int(y) - m), min(nv, int(y) + m), max(0, int(x) - m), min(nu, int(x) + m)
            yy, xx = np.mgrid[a0:a1, b0:b1]; s, t = (xx - x) * px, (yy - y) * px
            along, across = s * np.cos(a) + t * np.sin(a), -s * np.sin(a) + t * np.cos(a)
            d = np.hypot(np.maximum(abs(along) - long, 0), across); w = smooth(0.0034, 0.0024, d); edge = np.exp(-((d - 0.0037) / 0.0011) ** 2)
            tone = dull * (0.34 + 0.05 * np.sin(along * 700 + x))
            rgb[a0:a1, b0:b1] = rgb[a0:a1, b0:b1] * (1 - w * (1 - 0) - 0.45 * edge * (1 - w))[..., None] + (tone * w)[..., None] * np.array([1.0, 0.995, 0.985])
            rough[a0:a1, b0:b1] = rough[a0:a1, b0:b1] * (1 - w) + 0.26 * w
    return name, rgb, np.clip(rough, 0.2, 0.95), relief, px

# ---------------------------------------------------------------- broken corner
def sky(h, px, turns=14, reach=0.10):
    """Share of the sky each point of a height field can see."""
    total = np.zeros_like(h); steps = np.unique(np.geomspace(1.5, reach / px, 11).round(1))
    pad = int(reach / px) + 2; big = np.pad(h, pad, mode="edge"); yy, xx = np.mgrid[0:h.shape[0], 0:h.shape[1]]
    for a in np.arange(turns) * 2 * np.pi / turns:
        horizon = np.zeros_like(h)
        for s in steps:
            there = ndi.map_coordinates(big, [yy + pad + s * np.sin(a), xx + pad + s * np.cos(a)], order=1)
            horizon = np.maximum(horizon, (there - h) / (s * px))
        total += 1 - horizon / np.sqrt(1 + horizon ** 2)
    return total / turns

def broken_face(args):
    st, nu, nv, seed = args
    """The fracture runs around some stones and through others, as in strong concrete."""
    length = CUT * R2; px = H / nv; rng = np.random.default_rng(seed)
    a = np.array([X - CUT, 0, Z]); along = np.array([1, 0, -1]) / R2; out = np.array([1, 0, 1]) / R2
    margin = (nu * px - length) / 2
    v, u = np.meshgrid((np.arange(nv) + 0.5) * px, (np.arange(nu) + 0.5) * px - margin, indexing="ij")
    base = a + u[..., None] * along + (H - v)[..., None] * np.array([0, 1, 0])
    # Large conchoidal steps first, then finer tearing.
    k = 1 - v / H
    big = 0.026 + 0.020 * (1 - k) + 0.092 * fbm(base, 3.4, 3, 0.5, 103)
    ridge = np.abs(fbm(base, 9.5, 4, 0.55, 107)); h = big + 0.040 * (0.35 - ridge) + 0.010 * fbm(base, 34, 4, 0.6, 109)
    who = np.full((nv, nu), -1); rel = st["C"] - a; cn = rel @ out; cu = (rel @ along + margin) / px; cv = (H - st["C"][:, 1]) / px
    order = [i for i in np.argsort(-st["R"]) if abs(cn[i] - 0.03) < 0.11 and -30 < cu[i] < nu + 30 and -30 < cv[i] < nv + 30]
    steps = 48
    for i in order:
        reach = st["R"][i] * 1.15 / px
        a0, a1, b0, b1 = max(0, int(cv[i] - reach)), min(nv, int(cv[i] + reach) + 2), max(0, int(cu[i] - reach)), min(nu, int(cu[i] + reach) + 2)
        if a1 - a0 < 2 or b1 - b0 < 2: continue
        n = cn[i] + np.linspace(-1.12, 1.12, steps) * st["R"][i]
        f = stone_field(st, i, base[a0:a1, b0:b1, None, :] + n[:, None] * out)
        inside = f < 1; any_ = inside.any(-1)
        first = np.clip(inside.argmax(-1), 1, steps - 1); last = np.clip(steps - 1 - inside[..., ::-1].argmax(-1), 0, steps - 2)
        pick = lambda k: np.take_along_axis(f, k[..., None], -1)[..., 0]
        gap = n[1] - n[0]; f0, f1, f2, f3 = pick(first - 1), pick(first), pick(last), pick(last + 1)
        lo = n[first - 1] + gap * np.clip((f0 - 1) / np.maximum(f0 - f1, 1e-6), 0, 1)
        hi = n[last] + gap * np.clip((1 - f2) / np.maximum(f3 - f2, 1e-6), 0, 1)
        hh = h[a0:a1, b0:b1]; ww = who[a0:a1, b0:b1]
        crossed = any_ & (hh > lo) & (hh < hi)
        if crossed.sum() < 0.12 * any_.sum(): continue
        s = st["state"][i]
        if s < 0.52:    # left standing proud
            raise_ = any_ & (hi > hh); limit = np.minimum(hi, hh + 0.045)
            hh[raise_] = limit[raise_]; ww[raise_] = i
        elif s < 0.74:  # pulled out, leaving its print
            drop = any_ & (lo < hh) & (hh < hi + 0.004); hh[drop] = np.maximum(lo[drop], hh[drop] - 0.04); ww[drop] = -1
        else:           # split clean through
            hh[crossed] = ndi.gaussian_filter(hh, 5)[crossed]; ww[crossed] = i
    pos = base + h[..., None] * out; flat = pos.reshape(-1, 3); uv = np.stack([u, v], -1)
    rgb, rough, relief = mortar(flat, seed, uv.reshape(-1, 2), px, broken=True)
    rgb = rgb.reshape(nv, nu, 3) * 1.35; rough = rough.reshape(nv, nu) + 0.16; relief = relief.reshape(nv, nu) * 1.1
    on = who >= 0; m_rgb, m_rough = mineral(st, who[on], pos[on], uv[on], px)
    dust = smooth(-0.1, 0.6, fbm(pos[on], 30, 4, 0.6, 113))[:, None] * 0.38
    rgb[on] = m_rgb * (1 - dust) + 0.25 * dust; rough[on] = m_rough + 0.12; relief[on] = 0.0006 * fbm(pos[on], 160, 3, 0.6, 127)
    h = np.clip(h + relief, -0.028, 0.105)
    # Paste stays lighter on ridges and darker in the hollows.
    cavity = h - ndi.gaussian_filter(h, 0.012 / px); rgb *= np.clip(1 + cavity * 14, 0.7, 1.2)[..., None]
    # A lamp from above leaves the hollows darker than an even sky would.
    rgb *= (0.05 + 0.95 * sky(h, px) ** 1.3)[..., None]
    return "broken", rgb, np.clip(rough, 0.3, 0.98), h, px

# ---------------------------------------------------------------- resin
def periodic(n, centre, width, seed):
    """Tileable noise with one dominant wavelength, in cycles per tile."""
    f = np.hypot(*np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n))
    spectrum = np.fft.fft2(np.random.default_rng(seed).normal(size=(n, n))) * np.exp(-(((f - centre) / width) ** 2))
    a = np.fft.ifft2(spectrum).real
    return a / a.std()

def resin(n=512):
    """Self-levelled resin. RG is the slope of long smooth waves, B is cloudiness with a little dust."""
    height = periodic(n, 3, 1.6, 301) * 9 + periodic(n, 7, 2.5, 302) * 0.55
    gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2; gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
    scale = 3.0 * np.hypot(gx, gy).std()
    cloud = 0.5 + 0.11 * periodic(n, 2.5, 2, 304) + 0.05 * periodic(n, 11, 6, 305)
    rng = np.random.default_rng(306); yy, xx = np.mgrid[0:n, 0:n]
    for x, y, r in zip(rng.uniform(4, n - 4, 46), rng.uniform(4, n - 4, 46), rng.uniform(0.6, 1.5, 46)):
        cloud += 0.5 * np.exp(-((xx - x) ** 2 + (yy - y) ** 2) / r ** 2)
    return np.stack([0.5 + gx / scale / 2, 0.5 + gy / scale / 2, cloud], -1)

def foil(n=1024):
    """Plastic foil, creased as it comes off the roll. RG is its slope. The scan is of a crumpled one, so its larger waves are pressed flat."""
    a = np.asarray(Image.open(fetch("foil")).convert("RGB").resize((n, n), Image.Resampling.BOX), np.float32) / 255 * 2 - 1
    slope = np.stack([a[..., 0], -a[..., 1]]) / np.maximum(a[..., 2], 0.3)
    blur = lambda width: np.stack([ndi.gaussian_filter(s, n * width, mode="wrap") for s in slope])
    waves, folds = blur(1 / 40), blur(1 / 170)
    slope = waves * 0.45 + (folds - waves) * 0.8 + (slope - folds) * 1.5
    return np.stack([*(0.5 + slope * 0.55), np.full((n, n), 0.5)], -1)

# Heights in the coating, as in model.py: base coat, quartz broadcast, deep gloss finish. The cut picture is one unit long.
STRATA, BASE, BED = 0.2, 0.040, 0.090
def strata(w=3072):
    """Cut edge of the coating: base coat, quartz broadcast, deep gloss finish."""
    h = round(w * STRATA); rng = np.random.default_rng(401); x = (np.arange(w) + 0.5) / w; y = STRATA * (1 - (np.arange(h) + 0.5) / h); xx, yy = np.meshgrid(x, y)
    ring = np.stack([np.cos(2 * np.pi * xx) / (2 * np.pi), np.sin(2 * np.pi * xx) / (2 * np.pi), yy], -1)  # wraps without a seam
    rgb = np.array([0.0105, 0.0135, 0.0190]) * (1 + 0.25 * fbm(ring, 60, 4, 0.6, 402))[..., None]
    gloss = np.array([0.0042, 0.0060, 0.0098]) * (1 + 0.35 * fbm(ring, 9, 3, 0.5, 403))[..., None]
    level = BED - 0.0015 + 0.0016 * fbm(ring, 22, 3, 0.6, 404)
    rgb = np.where((yy > level)[..., None], gloss, rgb)
    def grains(n, lo, hi, r0, r1, tones, cover):
        cx, cy, r = rng.random(n), rng.uniform(lo, hi, n), rng.uniform(r0, r1, n); tone = rng.choice(tones, n) * rng.uniform(0.7, 1.25, n); hue = rng.normal(0, 1, n)
        for k in range(n):
            # Only the part of the picture around it. It wraps from the right to the left.
            i = np.arange(int((cx[k] - r[k] * 1.4) * w), int((cx[k] + r[k] * 1.4) * w) + 2); j = np.arange(max(0, int((STRATA - cy[k] - r[k] * 1.4) * w)), min(h, int((STRATA - cy[k] + r[k] * 1.4) * w) + 2))
            if not len(j): continue
            at = np.ix_(j, i % w); dx = ((i + 0.5) / w - cx[k])[None, :]; dy = yy[j, 0][:, None] - cy[k]
            # A crushed grain, sawn through: straight sides, no two alike.
            turn, off = rng.uniform(0, 2 * np.pi) + np.arange(6) * np.pi / 3 + rng.uniform(-0.45, 0.45, 6), r[k] * rng.uniform(0.62, 1.0, 6)
            d = (np.cos(turn) * dx[..., None] + np.sin(turn) * dy[..., None] - off).max(-1); m = smooth(0.4 / w, -0.6 / w, d) * cover; rim = 1 - 0.45 * np.exp(-((d / 0.0008) ** 2))
            # A crystal is clear in one place and milky in another.
            uv = np.stack(np.broadcast_arrays(dx, dy), -1).reshape(-1, 2) * 2.5 + rng.uniform(0, 1, 2); real = look("marble", uv, 2.5 / w)[:, 1].reshape(m.shape)
            shade = np.clip(1 + 1.1 * (real - 1), 0.35, 1.9) * (1 + 0.16 * np.sign(np.cos(turn[0]) * dx + np.sin(turn[0]) * dy)) * (1 + 14 * np.clip(-d, 0, 0.012) - 0.05)
            rgb[at] = rgb[at] * (rim * (1 - m))[..., None] + (tone[k] * shade * m)[..., None] * (1 + hue[k] * np.array([0.035, 0.0, -0.03]))
    grains(900, 0.002, BASE - 0.003, 0.0008, 0.0022, [0.02, 0.035, 0.06, 0.10], 0.8)
    crystals = [0.035, 0.06, 0.11, 0.17, 0.26, 0.38, 0.52]
    grains(780, BASE + 0.0015, BED - 0.004, 0.0026, 0.0048, crystals, 1.0); grains(430, BASE + 0.004, BED - 0.005, 0.0048, 0.0076, crystals, 1.0); grains(420, BASE + 0.002, BED - 0.003, 0.0016, 0.0030, crystals, 1.0)
    return rgb

QUARTZ = 0.6  # metres across one tile
def settled(n):
    """
    The quartz bed seen from above, n pixels to a tile. Rapier has let every grain fall until it lay still (lab/quartz.mjs),
    so they rest on their faces and on each other, with real gaps between them. Gives the height, the slope, how much
    each face looks up, and which grain it belongs to.
    """
    bed = json.loads((HERE / "quartz.json").read_text()); shapes = [np.array(faces) for faces in bed["shapes"]]; px = QUARTZ / n
    height = np.zeros((n, n)); slope = np.zeros((n, n, 2)); level = np.ones((n, n)); owner = np.full((n, n), -1)
    for index, (shape, r, cx, cy, cz, *turn) in enumerate(bed["grains"]):
        faces = shapes[int(shape)]; nx, ny, nz = Rotation.from_quat(turn).apply(faces[:, :3]).T; off = faces[:, 3] * r
        i = np.arange(int((cx - r * 1.45) / px), int((cx + r * 1.45) / px) + 2); j = np.arange(int((cz - r * 1.45) / px), int((cz + r * 1.45) / px) + 2)
        run = nx * ((i + 0.5) * px - cx)[None, :, None] + nz * ((j + 0.5) * px - cz)[:, None, None]
        up, down = ny > 0.02, ny < -0.02; steep = ~(up | down)
        planes = (off[up] - run[..., up]) / ny[up]; which = planes.argmin(-1); top = np.take_along_axis(planes, which[..., None], -1)[..., 0]
        foot = ((off[down] - run[..., down]) / ny[down]).max(-1); at = np.ix_(j % n, i % n)
        on = (top > foot) & (run[..., steep] < off[steep]).all(-1) & (top + cy > height[at])
        height[at] = np.where(on, top + cy, height[at]); level[at] = np.where(on, ny[up][which], level[at]); owner[at] = np.where(on, index, owner[at])
        slope[at] = np.where(on[..., None], np.stack([nx[up][which], nz[up][which]], -1), slope[at])
    return height, slope, level, owner

def quartz(n=1536, twice=2):
    """
    Quartz thrown into wet resin until it takes no more. Crushed grains have flat faces, so each face holds one slope and
    flashes as a whole. RG is that slope, B the root of the tone, darker where less of the sky reaches down.
    Made larger and shrunk, which leaves clean edges.
    """
    small = n; n *= twice; px = QUARTZ / n; height, slope, level, owner = settled(n)
    rng = np.random.default_rng(411); count = owner.max() + 1
    shades = rng.choice([0.035, 0.06, 0.10, 0.17, 0.28, 0.45, 0.70], count, p=[0.16, 0.20, 0.21, 0.17, 0.13, 0.09, 0.04]) * rng.uniform(0.8, 1.2, count)
    # How much of the sky each place sees: the horizon in twelve directions.
    sky = np.zeros((n, n))
    for turn in np.arange(12) * np.pi / 6:
        rise = np.zeros((n, n))
        for step in np.geomspace(2, 0.013 / px, 9):
            dx, dy = int(round(step * np.cos(turn))), int(round(step * np.sin(turn)))
            rise = np.maximum(rise, (np.roll(height, (-dy, -dx), (0, 1)) - height) / (np.hypot(dx, dy) * px))
        sky += 1 / 12 / (1 + rise ** 2)
    tone = np.where(owner < 0, 0.02, shades[owner] * (1 + 0.5 * (level - 0.6)))
    tone *= 1.4 * sky ** 0.8 * np.clip(0.72 + (height - np.quantile(height, 0.3)) / 0.012, 0.35, 1.25)
    # Milky veins and clear places run through the crystals.
    yy, xx = np.mgrid[0:n, 0:n]; tone *= np.clip(1 + 0.9 * (look("marble", np.stack([xx.ravel(), yy.ravel()], -1) * px * 0.75 / QUARTZ, px)[:, 1].reshape(n, n) - 1), 0.4, 1.6)
    shrink = lambda a: a.reshape(small, twice, small, twice).mean((1, 3))
    return np.stack([shrink(slope[..., 0]) * 0.5 + 0.5, shrink(slope[..., 1]) * 0.5 + 0.5, np.sqrt(shrink(tone).clip(0, 1))], -1)

# ---------------------------------------------------------------- atlas
def normal_map(height, px, strength=1.0):
    dy, dx = np.gradient(height, px); n = np.stack([-dx * strength, dy * strength, np.ones_like(height)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)

def to_srgb(c):
    c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)

def layout(size):
    """Where every face sits in the side atlas, in pixels."""
    s = size / 2048; ppu = 840 * s; pad = int(round(8 * s)); row = int(round(H * ppu))
    rows = [pad + i * (row + 2 * pad) for i in range(4)]
    broken_h = size - (rows[3] + row + 3 * pad) - pad
    return dict(size=size, ppu=ppu, pad=pad, row=row, back=(2 * pad, rows[0], 2.4), front=(2 * pad, rows[1], 2.06), left=(2 * pad, rows[2], 1.7), right=(2 * pad, rows[3], 1.36), broken=(2 * pad, rows[3] + row + 3 * pad, broken_h))

def main():
    t = time.time(); st = pack(); print("stones", len(st["R"]), "%.1fs" % (time.time() - t), flush=True)
    size = int(2048 * SCALE); L = layout(size); ppu, pad, row = L["ppu"], L["pad"], L["row"]; e = 1 / ppu
    jobs = []
    def side(name, corner, axis, length, seed):
        nu, nv = int(round(length * ppu)) + 2 * pad, row + 2 * pad; axis = np.array(axis, float); down = np.array([0, -1.0, 0])
        origin = np.array(corner, float) - axis * pad * e - down * pad * e
        jobs.append((flat_face, (st, name, origin, axis * e, down * e, nu, nv, seed, False)))
    side("back", (X, H, -Z), (-1, 0, 0), 2.4, 201); side("front", (-X, H, Z), (1, 0, 0), 2.06, 202)
    side("left", (-X, H, -Z), (0, 0, 1), 1.7, 203); side("right", (X, H, 0.51), (0, 0, -1), 1.36, 204)
    tw = int(1708 * SCALE); te = 2.4 / (tw - 2 * pad); th = int(round(1.7 / te)) + 2 * pad
    jobs.append((flat_face, (st, "top", np.array([-X, H, -Z]) - np.array([1, 0, 1]) * pad * te, np.array([te, 0, 0]), np.array([0, 0, te]), tw, th, 205, True)))
    jobs.append((flat_face, (st, "polished", np.array([-X, H - 0.02, -Z]) - np.array([1, 0, 1]) * pad * te, np.array([te, 0, 0]), np.array([0, 0, te]), tw, th, 207, "deep")))
    bh = L["broken"][2]; bw = int(round((CUT * R2 + 0.06) * bh / H))
    jobs.append((broken_face, (st, bw, bh, 206)))
    for name in SOURCES: scan(name, te); scan(name, e)  # once for all of them
    faces = {}
    with ProcessPoolExecutor(4) as pool:
        for future in [pool.submit(fn, a) for fn, a in sorted(jobs, key=lambda j: -(j[1][5] * j[1][6] if len(j[1]) > 5 else j[1][1] * j[1][2] * 3))]:
            name, *rest = future.result(); faces[name] = rest; print(name, rest[0].shape, "%.1fs" % (time.time() - t), flush=True)
    colour = np.full((size, size, 3), 0.2); detail = np.full((size, size, 3), 0.5)
    for name in ("back", "front", "left", "right"):
        rgb, r, h, px = faces[name]; x, y, _ = L[name]; hh, ww = h.shape; ys, xs = slice(y - pad, y - pad + hh), slice(x - pad, x - pad + ww)
        colour[ys, xs] = rgb; detail[ys, xs] = pack_detail(h, px, r, 0.85)
    rgb, r, h, px = faces["broken"]; x, y, _ = L["broken"]; hh, ww = h.shape
    colour[y:y + hh, x:x + ww] = rgb; detail[y:y + hh, x:x + ww] = pack_detail(h, px, r)
    np.savez_compressed(HERE / "fracture.npz", h=h.astype(np.float32), px=px, rect=np.array([x, y, ww, hh]), size=size, top=np.array([tw, th, pad]))
    top = faces["top"]
    save("floor-sides", to_srgb(colour), 62); save("floor-sides-n", detail, 62)
    save("floor-top", to_srgb(top[0]), 64); save("floor-top-n", pack_detail(top[2], top[3], top[1], 0.9), 64)
    save("floor-polished", to_srgb(faces["polished"][0]), 62)
    coating(); save("floor-resin", resin(), 94, small=0); sheet()
    print("done %.1fs" % (time.time() - t), flush=True)

def coating():
    save("floor-strata", to_srgb(strata()), 72); save("floor-quartz", quartz(), 62)

def sheet(): save("floor-foil", foil(), 72, small=2)

def pack_detail(height, px, rough, strength=1.0):
    """Red and green hold the surface slope, blue the roughness."""
    n = normal_map(height, px, strength)
    return np.stack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, rough], -1)

def save(name, a, quality, small=3):
    image = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)); OUT.mkdir(parents=True, exist_ok=True)
    image.save(OUT / f"{name}.webp", quality=quality, method=6, use_sharp_yuv=True)
    if small:  # phones
        image.resize((image.width // small, image.height // small), Image.Resampling.LANCZOS).save(OUT / f"{name}-sm.webp", quality=quality + 8, method=6, use_sharp_yuv=True)

if __name__ == "__main__":
    coating() if "coating" in sys.argv else sheet() if "foil" in sys.argv else main()
