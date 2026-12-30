"""
Macro surfaces for scene 2, from the website's own concrete generator: a fresh fracture, and the same concrete polished.
    python stone_tex.py broken|deep [folder] [scale]
The generator was made for a slab seen whole. For close-ups three things change here, the website's file stays as it is:
stones are followed to their very tips, granite is made of real crystals, and pale grains in dark rock are round-ish, not square.
"""
import os
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")          # the cores are shared out below
import multiprocessing
import sys
import threading
import time
import types
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path

import cv2
import fast  # noqa: F401
import numpy as np

WORK = Path(__file__).resolve().parent.parent
which = sys.argv[1] if len(sys.argv) > 1 else ""
out = Path(sys.argv[2]) if len(sys.argv) > 2 else WORK / "tex"
scale = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
out.mkdir(parents=True, exist_ok=True)

FILE = Path(__file__).resolve().parent / "floor/textures.py"
CORES = int(os.environ.get("CORES", max(2, (os.cpu_count() or 4) - 4)))
team = ThreadPoolExecutor(CORES)
code = FILE.read_text()


def change(old, new):
    global code
    assert code.count(old) == 1, (old, code.count(old))
    code = code.replace(old, new)


change('reach = st["R"][i] * 1.18 / px', 'reach = st["R"][i] * 1.75 / px')
change('if a0 >= a1 or b0 >= b1: continue\n        f = stone_field(st, i, p[a0:a1, b0:b1])', 'if a0 >= a1 or b0 >= b1: continue\n        f = whole(st, i, p[a0:a1, b0:b1])')
change('for i in np.flatnonzero(abs(off) < st["R"] * 1.15):', 'for i in np.flatnonzero(abs(off) < st["R"] * 1.6):')
change('reach = st["R"][i] * 1.15 / px', 'reach = st["R"][i] * 1.75 / px')
change('cell = value_noise(q, 330, 31); cell2 = value_noise(q, 190, 37)\n    crystal = np.where(cell > 0.66, 1.75, np.where(cell2 < 0.30, 0.22, 1.0))', 'crystal, grain = crystals(q, kind)')
change('shade = np.where(np.isin(kind, [2, 3]) & (cell > 0.80), shade * 1.9, shade)', 'shade = np.where(np.isin(kind, [2, 3]), shade * (1 + 0.9 * grain), shade)')

# All cores share the work. The pictures stay the same.
change('d, i = cKDTree(c).query(warp, k=1, workers=1)', 'd, i = cKDTree(c).query(warp, k=1, workers=CORES)')
start, end = code.index('    for i in np.flatnonzero(abs(off) < st["R"] * 1.6):'), code.index('    radius = np.where(who >= 0')
loop = code[start:end].replace('max(0, int(cv[i] - reach))', 'max(r0, int(cv[i] - reach))').replace('min(nv, int(cv[i] + reach) + 2)', 'min(r1, int(cv[i] + reach) + 2)')
code = code[:start] + '    def band(r):\n        r0, r1 = r\n' + ''.join('    ' + line + '\n' for line in loop.splitlines()) + '    rows = np.linspace(0, nv, 3 * CORES + 1).astype(int); list(team.map(band, zip(rows[:-1], rows[1:])))\n' + code[end:]
start, end = code.index('    for i in order:\n        reach = st["R"][i] * 1.75 / px'), code.index('        hh = h[a0:a1, b0:b1]; ww = who[a0:a1, b0:b1]')
code = code[:start] + """    for i, got in zip(order, fields(order, nu, nv)):
        if got is None: continue
        a0, a1, b0, b1, any_, lo, hi = got
""" + code[end:]
change("""    for a in np.arange(turns) * 2 * np.pi / turns:
        horizon""", """    def turn(a):
        horizon""")
change("""        total += 1 - horizon / np.sqrt(1 + horizon ** 2)
""", """        return 1 - horizon / np.sqrt(1 + horizon ** 2)
    for seen in team.map(turn, np.arange(turns) * 2 * np.pi / turns): total += seen
""")

T = types.ModuleType("textures")
T.team, T.CORES = team, CORES
T.__file__ = str(FILE)
sys.modules["textures"] = T
exec(compile(code, str(FILE), "exec"), T.__dict__)


def spread(f, *points):
    """Runs f on slices of the points side by side and puts the answers together again."""
    n = len(points[0])
    if n < 150000 or threading.current_thread() is not threading.main_thread():
        return f(*points)
    at = np.linspace(0, n, 4 * CORES + 1).astype(int)
    parts = list(team.map(lambda r: f(*(p[r[0]:r[1]] for p in points)), zip(at[:-1], at[1:])))
    return tuple(np.concatenate(x) for x in zip(*parts)) if isinstance(parts[0], tuple) else np.concatenate(parts)


one_noise, one_mineral = T.value_noise, T.mineral


def value_noise(p, freq, seed):
    flat = p.reshape(-1, 3)
    one_noise(flat[:1], freq, seed)                                              # makes the table once, before the others need it
    return spread(lambda q: one_noise(q, freq, seed), flat).reshape(p.shape[:-1])


T.value_noise, T.mineral = value_noise, lambda st, ids, p: spread(lambda i, q: one_mineral(st, i, q), ids, p)


def whole(st, i, p):
    """The stone, with its longest corners rounded off so that none reaches past 1.7 radii."""
    r = np.linalg.norm(p - st["C"][i], axis=-1) / st["R"][i]
    return np.maximum(T.stone_field(st, i, p), 1 + (r - 1.62) * 1.5)


# --- the fracture asks every stone where it begins and ends behind each pixel: many processes answer together
def ready(nu, nv, st):
    """What broken_face knows about the face, for the helpers."""
    global face
    px = T.H / nv; a = np.array([T.X - T.CUT, 0, T.Z]); along = np.array([1, 0, -1]) / T.R2; out_ = np.array([1, 0, 1]) / T.R2
    margin = (nu * px - T.CUT * T.R2) / 2
    v, u = np.meshgrid((np.arange(nv) + 0.5) * px, (np.arange(nu) + 0.5) * px - margin, indexing="ij")
    base = a + u[..., None] * along + (T.H - v)[..., None] * np.array([0, 1, 0]); rel = st["C"] - a
    face = st, nu, nv, px, base, out_, rel @ out_, (rel @ along + margin) / px, (T.H - st["C"][:, 1]) / px


def field(i):
    st, nu, nv, px, base, out_, cn, cu, cv = face
    steps, reach = 72, st["R"][i] * 1.75 / px
    a0, a1, b0, b1 = max(0, int(cv[i] - reach)), min(nv, int(cv[i] + reach) + 2), max(0, int(cu[i] - reach)), min(nu, int(cu[i] + reach) + 2)
    if a1 - a0 < 2 or b1 - b0 < 2:
        return None
    n = cn[i] + np.linspace(-1.7, 1.7, steps) * st["R"][i]; gap = n[1] - n[0]
    parts, rows = [], max(1, int(6e5 / ((b1 - b0) * steps)))
    for r in range(a0, a1, rows):
        f = whole(st, i, base[r:min(a1, r + rows), b0:b1, None, :] + n[:, None] * out_)
        inside = f < 1; any_ = inside.any(-1)
        first = np.clip(inside.argmax(-1), 1, steps - 1); last = np.clip(steps - 1 - inside[..., ::-1].argmax(-1), 0, steps - 2)
        pick = lambda k: np.take_along_axis(f, k[..., None], -1)[..., 0]
        f0, f1, f2, f3 = pick(first - 1), pick(first), pick(last), pick(last + 1)
        parts.append((any_, n[first - 1] + gap * np.clip((f0 - 1) / np.maximum(f0 - f1, 1e-6), 0, 1), n[last] + gap * np.clip((1 - f2) / np.maximum(f3 - f2, 1e-6), 0, 1)))
    return (a0, a1, b0, b1, *(np.concatenate(x) for x in zip(*parts)))


def fields(order, nu, nv):
    with ProcessPoolExecutor(CORES, multiprocessing.get_context("spawn"), ready, (nu, nv, st)) as helpers:
        yield from helpers.map(field, order, chunksize=8)


T.fields = fields


def cells(q, size, seed):
    """Nearest and second nearest of a jittered crystal lattice: distances and a random number of the nearest."""
    g = q / size + seed * 3.17
    base = np.floor(g).astype(np.int64)
    d1 = np.full(len(q), 9.0, np.float32); d2 = d1.copy(); pick = np.zeros(len(q), np.float32)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                c = base + (dx, dy, dz)
                h = (c[:, 0] * 73856093 ^ c[:, 1] * 19349663 ^ c[:, 2] * 83492791 ^ seed * 2654435761) & 0xFFFFFFFF
                r = []
                for _ in range(4):
                    h = (h * 1664525 + 1013904223) & 0xFFFFFFFF
                    h ^= h >> 15
                    r.append((h & 0xFFFFFF).astype(np.float32) / 0x1000000)
                d = np.sqrt((c[:, 0] + r[0] - g[:, 0]) ** 2 + (c[:, 1] + r[1] - g[:, 1]) ** 2 + (c[:, 2] + r[2] - g[:, 2]) ** 2).astype(np.float32)
                near = d < d1
                d2 = np.where(near, d1, np.minimum(d2, d)); d1 = np.where(near, d, d1); pick = np.where(near, r[3], pick)
    return d1, d2, pick


def crystals(q, kind):
    """Granite: a mosaic of feldspar, quartz and mica. Basalt and dark limestone: few pale grains."""
    crystal, grain = np.ones(len(q)), np.zeros(len(q))
    on = np.flatnonzero(kind == 7)
    if len(on):
        p = q[on] + 0.0007 * np.stack([T.fbm(q[on], 420, 2, 0.5, s) for s in (171, 173, 179)], 1)
        d1, d2, pick = cells(p, 0.0040, 5)
        tone = np.select([pick < 0.17, pick < 0.45, pick < 0.88], [0.20, 0.78, 1.18], 1.62)
        edge = T.smooth(0.0, 0.16, d2 - d1)
        crystal[on] = 0.82 * (1 - edge) + tone * edge
    on = np.flatnonzero(np.isin(kind, [2, 3]))
    if len(on):
        p = q[on] + 0.0006 * np.stack([T.fbm(q[on], 480, 2, 0.5, s) for s in (181, 191, 193)], 1)
        d1, _, pick = cells(p, 0.0036, 9)
        size = 0.20 + 0.22 * np.clip((pick - 0.86) / 0.14, 0, 1)
        grain[on] = np.where(pick > 0.86, T.smooth(size + 0.07, size - 0.07, d1), 0)
    return crystal, grain


T.whole, T.crystals = whole, crystals


def save(name, rgb, rough, h, px):
    enc = np.where(rgb <= .0031308, rgb * 12.92, 1.055 * np.clip(rgb, 0, 1) ** (1 / 2.4) - .055)
    cv2.imwrite(str(out / f"{name}.png"), (np.clip(enc, 0, 1)[..., ::-1] * 255 + .5).astype(np.uint8))
    cv2.imwrite(str(out / f"{name}-rough.png"), (np.clip(rough, 0, 1) * 65535).astype(np.uint16))
    np.save(out / f"{name}-h.npy", h.astype(np.float32)); np.save(out / f"{name}-px.npy", px)


if __name__ == "__main__":
    t = time.time()
    st = T.pack(5)
    if which == "broken":
        nv = int(1500 * scale); nu = int(.72 / (T.H / nv))
        _, rgb, rough, h, px = T.broken_face((st, nu, nv, 11))
    else:
        n, m = int(3000 * scale), int(1800 * scale); px = .62 / n                         # 62 x 37 cm of polished floor
        _, rgb, rough, h, px = T.flat_face((st, "deep", np.array([-.45, T.H - .03, .30]), np.array([px, 0, 0]), np.array([0, 0, -px]), n, m, 23, "deep"))
    save(which, rgb, rough, h, px)
    print(which, h.shape, "relief", round(float(h.min()), 4), round(float(h.max()), 4), "px", px, f"{time.time() - t:.0f}s")
