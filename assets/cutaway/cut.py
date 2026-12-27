"""
Sawn edge of a floor slab, for the storeys on the home page. One strip that repeats without a seam:
a hard wearing layer, concrete with its aggregate, two layers of reinforcement and steel fibres.

    python cut.py          writes public/textures/slab-cut*.webp
    python cut.py 0.4 out  quick look at a smaller size, into another folder
"""
import sys, time
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "floor"))
from textures import fbm, mineral, pack_detail, smooth, stone_field, to_srgb, value_noise

SCALE = float(sys.argv[1]) if len(sys.argv) > 1 else 1.0
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else HERE.parents[1] / "public" / "textures"
# Height and length of the strip, in the units of the floor model, and its size in pixels.
H, ROWS = 0.9, int(320 * SCALE)
BARS = 16
L = H * 9.6
PX = H / ROWS
COLS = int(round(L / PX))
TOPPING = 0.098
BOX = [L, 20.0, 20.0]

def pack(seed=11):
    """Aggregate around the plane of the cut, after the same grading curve as the floor model."""
    rng = np.random.default_rng(seed)
    classes = [(0.044, 0.060, 0.10), (0.031, 0.043, 0.11), (0.022, 0.030, 0.10), (0.0155, 0.0215, 0.09), (0.0108, 0.0152, 0.08), (0.0072, 0.0106, 0.06)]
    C = np.zeros((0, 3)); R = np.zeros(0)
    for r0, r1, share in classes:
        deep = 1.05 * r1
        volume = L * (H - TOPPING) * 2 * deep
        wanted = share * volume / (4 / 3 * np.pi * ((r0 + r1) / 2) ** 3 * 0.62)
        n = int(wanted * 7)
        r = rng.uniform(r0, r1, n)
        c = np.stack([rng.uniform(0, L, n), rng.uniform(0.35 * r1, H - TOPPING - 0.8 * r1, n) + 5, rng.uniform(-deep, deep, n) + 5], 1)
        if len(C):
            near = cKDTree(C, boxsize=BOX).query_ball_point(c, (r + R.max()) * 0.86)
            clash = np.zeros(n, bool)
            for i, hits in enumerate(near):
                if not hits: continue
                d = C[hits] - c[i]; d[:, 0] = (d[:, 0] + L / 2) % L - L / 2
                clash[i] = (np.linalg.norm(d, axis=1) < (R[hits] + r[i]) * 0.88).any()
            c, r = c[~clash], r[~clash]
        alive = np.ones(len(c), bool)
        pairs = cKDTree(c, boxsize=BOX).query_pairs(2 * r1 * 0.88, output_type="ndarray")
        d = c[pairs[:, 0]] - c[pairs[:, 1]]; d[:, 0] = (d[:, 0] + L / 2) % L - L / 2
        gap = np.linalg.norm(d, axis=1) < (r[pairs[:, 0]] + r[pairs[:, 1]]) * 0.88
        for a, b in pairs[gap][np.argsort(pairs[gap][:, 0], kind="stable")]:
            if alive[a] and alive[b]: alive[b] = False
        keep = np.flatnonzero(alive)[: int(wanted)]
        C = np.concatenate([C, c[keep]]); R = np.concatenate([R, r[keep]])
    C = C - np.array([0, 5, 5]); n = len(C)
    normals = rng.normal(size=(n, 15, 3)); normals /= np.linalg.norm(normals, axis=2, keepdims=True)
    stretch = np.stack([np.ones(n), rng.uniform(0.62, 0.98, n), rng.uniform(0.72, 1.0, n)], 1)
    q, _ = np.linalg.qr(rng.normal(size=(n, 3, 3)))
    return dict(C=C, R=R, N=normals, S=stretch, Q=q, D=rng.uniform(0.70, 1.02, (n, 15)), K=rng.uniform(9, 20, n), kind=rng.choice(8, n, p=[0.30, 0.20, 0.18, 0.08, 0.09, 0.04, 0.04, 0.07]),
                tone=rng.uniform(0.82, 1.16, n), warm=np.clip(rng.normal(0.1, 0.6, n), -0.35, 1.4), off=rng.uniform(-9, 9, (n, 3)))

def grains(x, y, seed, classes, tones, share):
    """Sand, fine to coarse, scattered on a strip that closes on itself. Returns tone, where it is, and its relief."""
    rng = np.random.default_rng(seed); tone = np.zeros(len(x)); on = np.zeros(len(x)); relief = np.zeros(len(x))
    at = np.stack([x % L, y + 1], 1)
    for spacing, size, cover in classes:
        n = int(L * (H + 0.02) / spacing ** 2)
        c = np.stack([rng.uniform(0, L, n), rng.uniform(-0.01, H + 0.01, n) + 1], 1)
        d, i = cKDTree(c, boxsize=[L, 20.0]).query(at, k=1, workers=-1)
        r = size * rng.uniform(0.5, 1.25, n)[i]
        m = np.where(rng.random(n)[i] < cover, smooth(PX * 0.5, -PX * 0.5, d - r), 0)
        tone = tone * (1 - m) + rng.choice(tones, n, p=share)[i] * m
        on = on * (1 - m) + m; relief = relief * (1 - m) + 0.3 * np.maximum(r - d, 0) * m
    return tone, on, relief

def main():
    t = time.time(); st = pack(); print("stones", len(st["R"]), "%.1fs" % (time.time() - t), flush=True)
    v, u = np.meshgrid(H - (np.arange(ROWS) + 0.5) * PX, (np.arange(COLS) + 0.5) * PX, indexing="ij")
    turn = u / L * 2 * np.pi
    # Wound onto a drum, so that noise closes without a seam and keeps its scale.
    ring = np.stack([np.cos(turn) * L / (2 * np.pi), v, np.sin(turn) * L / (2 * np.pi)], -1)
    flat = ring.reshape(-1, 3)

    # Cement paste with its sand.
    paste = 0.205 * (1 + 0.16 * fbm(flat, 5, 5, 0.55, 53) + 0.12 * fbm(flat, 90, 3, 0.6, 59))
    wx, wy = (u.ravel() + 0.0016 * fbm(flat, 200, 2, 0.5, 41)), (v.ravel() + 0.0016 * fbm(flat, 200, 2, 0.5, 43))
    tone, on, relief = grains(wx, wy, 21, ((0.0068, 0.0036, 0.5), (0.0120, 0.0060, 0.40)), [0.075, 0.15, 0.24, 0.33, 0.45, 0.60], [0.15, 0.22, 0.25, 0.20, 0.13, 0.05])
    rgb = (paste * (1 - on) + tone * on).reshape(ROWS, COLS)[..., None] * np.array([1.0, 0.998, 0.99])
    rough = (0.62 + 0.08 * fbm(flat, 40, 3, 0.5, 61) - 0.12 * on).reshape(ROWS, COLS)
    relief = relief.reshape(ROWS, COLS)

    # Every stone the saw went through.
    f1 = np.full((ROWS, COLS), 9.0); f2 = np.full((ROWS, COLS), 9.0); who = np.full((ROWS, COLS), -1); X = np.zeros((ROWS, COLS))
    for i in np.flatnonzero(abs(st["C"][:, 2]) < st["R"] * 1.12):
        cx, cy = st["C"][i, 0] / PX, (H - st["C"][i, 1]) / PX; k = int(st["R"][i] * 1.18 / PX) + 2
        rows = np.arange(max(0, int(cy) - k), min(ROWS, int(cy) + k + 1)); cols = np.arange(int(cx) - k, int(cx) + k + 1)
        if not len(rows): continue
        at = np.ix_(rows, cols % COLS); xx = np.broadcast_to((cols + 0.5) * PX, (len(rows), len(cols)))
        p = np.stack([xx, np.broadcast_to((H - (rows + 0.5) * PX)[:, None], xx.shape), np.zeros(xx.shape)], -1)
        f = stone_field(st, i, p); w1, w2 = f1[at], f2[at]; closer = f < w1
        f2[at] = np.where(closer, w1, np.minimum(w2, f)); f1[at] = np.where(closer, f, w1); who[at] = np.where(closer, i, who[at]); X[at] = np.where(closer, xx, X[at])
    radius = np.where(who >= 0, st["R"][who], 1.0)
    inside = np.minimum(1 - f1, (f2 - f1) * 0.5 - 0.0014 / radius) * radius
    mask = smooth(-PX * 0.5, PX * 0.5, inside); hit = mask > 0
    m_rgb, m_rough = mineral(st, who[hit], np.stack([X[hit], v[hit], np.zeros(hit.sum())], -1))
    rgb[hit] = rgb[hit] * (1 - mask[hit][:, None]) + m_rgb * mask[hit][:, None]
    rough[hit] = rough[hit] * (1 - mask[hit]) + m_rough * mask[hit]; relief[hit] = relief[hit] * (1 - mask[hit]) + 0.0009 * mask[hit]
    seam = np.exp(-(inside / 0.0022) ** 2) * (who >= 0) * (0.4 + 0.6 * value_noise(ring, 60, 79))
    rgb *= (1 - 0.40 * seam)[..., None]; relief -= 0.0008 * seam
    print("aggregate %.1fs" % (time.time() - t), flush=True)

    rng = np.random.default_rng(31)
    def patch(x, y, reach):
        k = int(reach / PX) + 2; rows = np.arange(max(0, int(y / PX) - k), min(ROWS, int(y / PX) + k + 1)); cols = np.arange(int(x / PX) - k, int(x / PX) + k + 1)
        yy, xx = np.meshgrid((rows + 0.5) * PX - y, (cols + 0.5) * PX - x, indexing="ij")
        return np.ix_(rows, cols % COLS), xx, yy
    # Trapped air, cut open.
    for r in np.clip(rng.gamma(1.5, 0.0021, int(L * H * 150)) + 0.0016, 0, 0.016):
        at, xx, yy = patch(rng.uniform(0, L), rng.uniform(TOPPING + 0.02, H), r)
        d = np.hypot(xx, yy) * (1 + 0.1 * np.sin(3 * np.arctan2(yy, xx) + r * 9e3)); hole = smooth(PX * 0.5, -PX * 0.5, d - r) * (1 - mask[at]); deep = np.sqrt(np.clip(r * r - d * d, 0, None))
        rgb[at] *= (1 - hole * (0.42 + 0.42 * np.clip(deep / 0.006, 0, 1)))[..., None]; relief[at] -= deep * 0.8 * hole; rough[at] += 0.2 * hole
    # Long shallow arcs of the wire saw, closed on themselves.
    line = ndi.gaussian_filter1d(rng.normal(size=ROWS * 2), 0.8, mode="wrap"); bow = v / PX + 14 * SCALE * np.sin(2 * turn + 0.6) + 5 * SCALE * np.sin(5 * turn)
    arc = np.interp(bow % (ROWS * 2), np.arange(ROWS * 2 + 1), np.append(line, line[0])) * (0.4 + 0.6 * value_noise(ring, 4, 97))
    relief += 0.00009 * arc; rough += 0.03 * arc; rgb *= (1 + 0.022 * arc)[..., None]
    rgb *= (1 + 0.10 * fbm(ring, 2.4, 4, 0.5, 101))[..., None]

    def steel(x, y, half, thick, a, shine):
        at, xx, yy = patch(x, y, half + thick * 2.5); along, across = xx * np.cos(a) + yy * np.sin(a), -xx * np.sin(a) + yy * np.cos(a)
        d = np.hypot(np.maximum(abs(along) - half, 0), across) - thick; w = smooth(PX * 0.6, -PX * 0.6, d); edge = np.exp(-(np.maximum(d, 0) / (thick * 0.45)) ** 2) * (1 - w)
        grind = 1 + 0.16 * np.sin((yy + 0.2 * xx) * 2100 + x * 50) + 0.10 * fbm(np.stack([xx * 0.2 + x, yy, 0 * xx], -1), 260, 2, 0.6, 71)
        rgb[at] = rgb[at] * (1 - w - 0.62 * edge)[..., None] + (shine * grind * w)[..., None] * np.array([0.97, 0.99, 1.0])
        rough[at] = rough[at] * (1 - w) + 0.27 * w; relief[at] = relief[at] * (1 - w) + 0.0006 * w - 0.0012 * edge
    for _ in range(int(L * H * 20)):
        steel(rng.uniform(0, L), rng.uniform(TOPPING + 0.03, H - 0.02), 0.003 + rng.random() ** 6 * 0.05, 0.0034, rng.uniform(0, np.pi), rng.uniform(0.24, 0.42))
    # The reinforcement runs straight towards us.
    for k in range(BARS):
        steel((k + 0.5) * L / BARS, 0.255 * H, 0, 0.026, 0, 0.44); steel((k + 0.5) * L / BARS, 0.835 * H, 0, 0.026, 0, 0.40)

    # Hard wearing layer, trowelled into the fresh concrete.
    level = TOPPING + 0.0035 * fbm(ring, 14, 3, 0.6, 404); into = smooth(PX * 0.7, -PX * 0.7, (H - v) - level)
    tone, on, _ = grains(wx, wy, 77, ((0.0064, 0.0030, 0.62), (0.0130, 0.0062, 0.42)), [0.04, 0.07, 0.13, 0.24, 0.44], [0.30, 0.28, 0.22, 0.13, 0.07])
    hard = (0.045 * (1 + 0.2 * fbm(flat, 30, 3, 0.6, 63)) * (1 - on) + tone * on * 0.8).reshape(ROWS, COLS)[..., None] * np.array([0.93, 0.98, 1.08])
    rgb = rgb * (1 - into[..., None]) + hard * into[..., None]; rough = rough * (1 - into) + 0.42 * into; relief = relief * (1 - into) + 0.0004 * into
    joint = np.exp(-(((H - v) - level - 0.004) / 0.004) ** 2); rgb *= (1 - 0.34 * joint)[..., None]
    # Skin left by the formwork.
    skin = smooth(0.02, 0.004, v - 0.004 * fbm(ring, 9, 3, 0.5, 131)); rgb *= (1 + 0.18 * skin * (1 - mask))[..., None]

    OUT.mkdir(parents=True, exist_ok=True)
    def save(name, a, quality, by=1):
        image = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
        if by > 1: image = image.resize((image.width // by, image.height // by), Image.Resampling.LANCZOS)
        image.save(OUT / f"{name}.webp", quality=quality, method=6); print(name, image.size, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")
    detail = pack_detail(relief, PX, np.clip(rough, 0.2, 0.95), 1.0)
    save("slab-cut", to_srgb(rgb), 76); save("slab-cut-sm", to_srgb(rgb), 72, 2); save("slab-cut-n", detail, 78, 2)
    print("done %.1fs" % (time.time() - t))

if __name__ == "__main__":
    main()
