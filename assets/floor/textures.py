"""
Surfaces for the floor model. Everything is computed, so there is nothing to license.

Concrete is one 3D packing of aggregate that every face of the slab slices through.
Stones therefore continue around each corner, as they do in a real sawn sample.

    python textures.py          writes public/textures/floor-*.webp and fracture.npz (for model.py)
    python textures.py 0.33     quick look at a third of the size
    python textures.py 0.75 <folder> coating    only the pictures of the coating
"""
import sys, time
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent
SCALE = float(sys.argv[1]) if len(sys.argv) > 1 and __name__ == "__main__" else 0.75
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
    return f + 0.085 * fbm(p + st["off"][i], 0.9 / st["R"][i], 3, 0.55, 3)

# Linear reflectance. Neutral on purpose: greys, basalt, a little beige, no blue.
ROCK = np.array([[0.300, 0.300, 0.298], [0.430, 0.424, 0.410], [0.158, 0.158, 0.157], [0.068, 0.068, 0.067], [0.400, 0.368, 0.318], [0.215, 0.180, 0.148], [0.600, 0.596, 0.580], [0.330, 0.326, 0.320]])

def mineral(st, ids, p):
    """Colour and gloss of rock, evaluated in 3D so it follows every cut."""
    kind = st["kind"][ids]; q = p + st["off"][ids]
    rgb = ROCK[kind] * st["tone"][ids][:, None]
    rgb *= 1 + st["warm"][ids][:, None] * np.array([0.022, 0.004, -0.026])
    mottle = fbm(q, 26, 5, 0.6, 11); fine = fbm(q, 210, 3, 0.7, 17)
    shade = 1 + 0.30 * mottle + 0.26 * fine
    # Limestone and marble carry thin healed veins.
    vein = np.exp(-(fbm(q, 17, 4, 0.5, 23) / 0.028) ** 2) * smooth(0.0, 0.35, fbm(q, 9, 2, 0.5, 29))
    shade += np.where(np.isin(kind, [0, 2]), 0.85, np.where(np.isin(kind, [1, 4, 6]), -0.42, 0.0)) * vein
    # Granite is a mosaic of separate crystals.
    cell = value_noise(q, 330, 31); cell2 = value_noise(q, 190, 37)
    crystal = np.where(cell > 0.66, 1.75, np.where(cell2 < 0.30, 0.22, 1.0))
    shade = np.where(kind == 7, shade * crystal, shade)
    # Basalt and dark limestone show pin-prick pale grains.
    shade = np.where(np.isin(kind, [2, 3]) & (cell > 0.80), shade * 1.9, shade)
    rough = np.select([kind == 3, kind == 7, np.isin(kind, [1, 6])], [0.34, 0.36, 0.40], 0.44) + 0.10 * mottle + 0.08 * fine
    return rgb * np.clip(shade, 0.12, 2.6)[:, None], np.clip(rough, 0.22, 0.75)

def mortar(p, seed, broken=False):
    """Cement paste with graded sand. Returns colour, roughness and fine relief."""
    n = p.shape[0]; rng = np.random.default_rng(seed)
    lo, hi = p.min(0) - 0.01, p.max(0) + 0.01
    warp = p + 0.0016 * np.stack([fbm(p, 260, 2, 0.5, s) for s in (41, 43, 47)], 1)
    paste = 0.235 * (1 + 0.16 * fbm(p, 5, 5, 0.55, 53) + 0.13 * fbm(p, 120, 3, 0.6, 59))
    rgb = paste[:, None] * np.array([1.0, 0.996, 0.985]); rough = np.full(n, 0.66) + 0.08 * fbm(p, 40, 3, 0.5, 61); relief = np.zeros(n)
    # Fine to coarse, so larger grains sit on top.
    for spacing, size, cover in ((0.0036, 0.0019, 0.62), (0.0062, 0.0033, 0.55), (0.0115, 0.0056, 0.42)):
        # A thin slab of candidate grains around this face is enough.
        span = hi - lo; count = int(np.prod(np.maximum(span, spacing * 2)) / spacing ** 3)
        axis = int(np.argmin(span)) if span.min() < 0.05 else None
        if axis is None: count = min(count, 900000)
        c = rng.uniform(lo, np.maximum(hi, lo + spacing * 2), (count, 3))
        d, i = cKDTree(c).query(warp, k=1, workers=1)
        r = size * rng.uniform(0.45, 1.25, count)[i]; on = rng.random(count)[i] < cover
        m = np.where(on, smooth(0.0005, -0.0005, d - r), 0)
        tone = rng.choice([0.075, 0.15, 0.24, 0.33, 0.45, 0.60], count, p=[0.13, 0.20, 0.25, 0.22, 0.14, 0.06])[i] * (1 + 0.25 * fbm(p, 420, 2, 0.6, 67))
        hue = np.clip(rng.normal(0.2, 0.8, count), -0.4, 2)[i]
        grain = tone[:, None] * (1 + hue[:, None] * np.array([0.05, 0.008, -0.055]))
        rgb = rgb * (1 - m[:, None]) + grain * m[:, None]
        rough = rough * (1 - m) + (0.42 + 0.12 * rng.random(count)[i]) * m
        relief = relief * (1 - m) + (0.00035 + 0.35 * np.maximum(r - d, 0) * (1.6 if broken else 0.35)) * m
    return rgb, rough, relief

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
    flat = p.reshape(-1, 3)
    rgb, rough, relief = mortar(flat, seed)
    if ground and ground != "deep":
        calm = rgb.mean(0); rgb = calm + (rgb - calm) * 0.62
    rgb = rgb.reshape(nv, nu, 3); rough = rough.reshape(nv, nu); relief = relief.reshape(nv, nu)
    on = mask > 0; m_rgb, m_rough = mineral(st, who[on], p[on])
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
            tone = dull * (0.36 + 0.08 * np.sin(along * 2600))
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
    pos = base + h[..., None] * out; flat = pos.reshape(-1, 3)
    rgb, rough, relief = mortar(flat, seed, broken=True)
    rgb = rgb.reshape(nv, nu, 3) * 1.12; rough = rough.reshape(nv, nu) + 0.16; relief = relief.reshape(nv, nu) * 2.2
    on = who >= 0; m_rgb, m_rough = mineral(st, who[on], pos[on])
    dust = smooth(-0.1, 0.6, fbm(pos[on], 30, 4, 0.6, 113))[:, None] * 0.38
    rgb[on] = m_rgb * (1 - dust) + 0.25 * dust; rough[on] = m_rough + 0.12; relief[on] = 0.0006 * fbm(pos[on], 160, 3, 0.6, 127)
    h = np.clip(h + relief, -0.028, 0.105)
    # Paste stays lighter on ridges and darker in the hollows.
    cavity = h - ndi.gaussian_filter(h, 0.012 / px); rgb *= np.clip(1 + cavity * 14, 0.7, 1.2)[..., None]
    # A lamp from above leaves the hollows darker than an even sky would.
    rgb *= (0.05 + 0.95 * sky(h, px) ** 2.1)[..., None]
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

# Heights in the coating, as in model.py: base coat, quartz broadcast, deep gloss finish. The cut picture is one unit long.
STRATA, BASE, BED = 0.2, 0.040, 0.090
def strata(w=2048):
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
            d = (np.cos(turn) * dx[..., None] + np.sin(turn) * dy[..., None] - off).max(-1); m = smooth(0.0005, -0.0005, d) * cover; rim = 1 - 0.45 * np.exp(-((d / 0.0010) ** 2))
            # A crystal is clear in one place and milky in another.
            shade = 1 + 0.32 * fbm(ring[at] + k, 190, 3, 0.6, 405) + 0.22 * np.sign(np.cos(turn[0]) * dx + np.sin(turn[0]) * dy)
            rgb[at] = rgb[at] * (rim * (1 - m))[..., None] + (tone[k] * shade * m)[..., None] * (1 + hue[k] * np.array([0.035, 0.0, -0.03]))
    grains(900, 0.002, BASE - 0.003, 0.0008, 0.0022, [0.02, 0.035, 0.06, 0.10], 0.8)
    crystals = [0.035, 0.06, 0.11, 0.17, 0.26, 0.38, 0.52]
    grains(780, BASE + 0.0015, BED - 0.004, 0.0026, 0.0048, crystals, 1.0); grains(430, BASE + 0.004, BED - 0.005, 0.0048, 0.0076, crystals, 1.0); grains(420, BASE + 0.002, BED - 0.003, 0.0016, 0.0030, crystals, 1.0)
    return rgb

QUARTZ = 0.6  # metres across one tile
def quartz(n=768):
    """
    Quartz thrown into wet resin until it takes no more, seen from above. Crushed grains have flat faces, so each
    face holds one slope and flashes as a whole. RG is that slope, B the root of the tone, darker in the gaps.
    """
    rng = np.random.default_rng(411); px = QUARTZ / n; height = np.full((n, n), -9.0); slope = np.zeros((n, n, 2)); tone = np.full((n, n), 0.02)
    count = 8200; size = (0.0030 + 0.0046 * rng.random(count) ** 1.7) / px; rest = rng.uniform(0, 0.0075, count) / px
    shades = rng.choice([0.035, 0.06, 0.10, 0.17, 0.28, 0.45, 0.70], count, p=[0.16, 0.20, 0.21, 0.17, 0.13, 0.09, 0.04]) * rng.uniform(0.8, 1.2, count)
    for r, z0, shade, (cx, cy) in zip(size, rest, shades, rng.uniform(0, n, (count, 2))):
        turn = rng.uniform(0, 2 * np.pi, 10); lean = np.concatenate([rng.uniform(0.02, 0.35, 2), rng.uniform(0.45, 0.8, 3), rng.uniform(0.92, 0.995, 5)]); off = r * rng.uniform(0.62, 1.0, 10)
        nx, ny, nz = lean * np.cos(turn), lean * np.sin(turn), np.sqrt(1 - lean ** 2)
        i = np.arange(int(cx - r * 1.5), int(cx + r * 1.5) + 2); j = np.arange(int(cy - r * 1.5), int(cy + r * 1.5) + 2)
        dx, dy = (i + 0.5 - cx)[None, :, None], (j + 0.5 - cy)[:, None, None]
        planes = (off - nx * dx - ny * dy) / nz; which = planes.argmin(-1); z = np.take_along_axis(planes, which[..., None], -1)[..., 0]
        at = np.ix_(j % n, i % n); on = (z > -0.4 * r) & (z + z0 > height[at])
        height[at] = np.where(on, z + z0, height[at]); slope[at] = np.where(on[..., None], np.stack([nx[which], ny[which]], -1), slope[at])
        tone[at] = np.where(on, shade * (1 + 0.5 * (nz[which] - 0.6)), tone[at])
    level = height.clip(-0.006 / px, None); deep = level - ndi.gaussian_filter(level, 0.006 / px, mode="wrap"); fine = level - ndi.gaussian_filter(level, 0.0016 / px, mode="wrap")
    tone = tone * np.clip(0.80 + deep * px * 95 + fine * px * 120, 0.10, 1.35)
    return np.stack([slope[..., 0] * 0.5 + 0.5, slope[..., 1] * 0.5 + 0.5, np.sqrt(tone.clip(0, 1))], -1)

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
    save("floor-sides", to_srgb(colour), 80); save("floor-sides-n", detail, 86)
    save("floor-top", to_srgb(top[0]), 80); save("floor-top-n", pack_detail(top[2], top[3], top[1], 0.9), 86)
    save("floor-polished", to_srgb(faces["polished"][0]), 80)
    coating(); save("floor-resin", resin(), 94, small=False)
    print("done %.1fs" % (time.time() - t))

def coating():
    save("floor-strata", to_srgb(strata()), 86); save("floor-quartz", quartz(), 86)

def pack_detail(height, px, rough, strength=1.0):
    """Red and green hold the surface slope, blue the roughness."""
    n = normal_map(height, px, strength)
    return np.stack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, rough], -1)

def save(name, a, quality, small=True):
    image = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)); OUT.mkdir(parents=True, exist_ok=True)
    image.save(OUT / f"{name}.webp", quality=quality, method=6, use_sharp_yuv=True)
    if small:  # phones
        image.resize((image.width // 2, image.height // 2), Image.Resampling.LANCZOS).save(OUT / f"{name}-sm.webp", quality=quality - 4, method=6, use_sharp_yuv=True)

if __name__ == "__main__":
    coating() if "coating" in sys.argv else main()
