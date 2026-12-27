"""The MONOBLOK logo as vectors, in the pixels of the official 400 x 102 file."""
import json
from pathlib import Path

DATA = json.loads((Path(__file__).resolve().parent / "logo.json").read_text())
PARTS = ("outer", "middle", "inner", "word", "tag")
# The official colours of the emblem on light ground. On dark ground the official file is all white.
COLOURS = {"outer": (0.40, 0.38, 0.66), "middle": (0.21, 0.23, 0.58), "inner": (0.68, 0.67, 0.82), "word": (0.21, 0.23, 0.58), "tag": (0.21, 0.23, 0.58)}


def path(part):
    import skia

    p = skia.Path()
    p.setFillType(skia.PathFillType.kEvenOdd)
    for op, v in DATA[part]:
        if op == "Z":
            p.close()
        else:
            {"M": p.moveTo, "L": p.lineTo, "Q": p.quadTo, "C": p.cubicTo}[op](*v)
    return p


def mask(parts, width, height, scale, x, y):
    """Coverage 0..1 of the parts, drawn `scale` pixels per logo pixel with the logo's corner at x, y."""
    import numpy as np
    import skia

    surface = skia.Surface(int(width), int(height))
    canvas = surface.getCanvas()
    canvas.clear(skia.ColorBLACK)
    canvas.translate(x, y)
    canvas.scale(scale, scale)
    for part in parts:
        canvas.drawPath(path(part), skia.Paint(AntiAlias=True, Color=skia.ColorWHITE))
    return surface.toarray()[..., 0].astype(np.float32) / 255


def outline(part, step=0.05):
    """Closed polygons of a part, curves cut into short straight pieces. For 3D."""
    loops, now = [], []
    for op, v in DATA[part]:
        if op == "M":
            now = [tuple(v)]
        elif op == "L":
            now.append(tuple(v))
        elif op in "QC":
            pts = [now[-1]] + [tuple(v[i:i + 2]) for i in range(0, len(v), 2)]
            size = sum(((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** 0.5 for a, b in zip(pts, pts[1:]))
            n = max(2, min(40, int(size / step / 6)))
            for k in range(1, n + 1):
                t, q = k / n, pts
                while len(q) > 1:
                    q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(q, q[1:])]
                now.append(q[0])
        elif now:
            clean = [now[0]]
            for p in now[1:]:
                if abs(p[0] - clean[-1][0]) + abs(p[1] - clean[-1][1]) > 1e-3:
                    clean.append(p)
            if abs(clean[0][0] - clean[-1][0]) + abs(clean[0][1] - clean[-1][1]) < 1e-3:
                clean.pop()
            if len(clean) > 2:
                loops.append(clean)
            now = []
    return loops
