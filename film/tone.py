"""The film's grade, compiled: exposure, vignette, film curve, saturation, navy shadows, grain, all in one pass over the picture."""
import math

import numpy as np
from numba import njit

import grade

N = 8192
_t = np.linspace(0, 1, N, dtype=np.float32)
_tone = np.interp(_t, grade._grid, np.maximum(grade._tone, 0)).astype(np.float32)
_to_lin = (_t ** 2.2).astype(np.float32)
_to_gam = (_t ** (1 / 2.2)).astype(np.float32)
_A = (grade._in @ grade._to2020).astype(np.float32)          # Rec.709 light to the curve's own primaries
_B = (grade._to709 @ grade._out).astype(np.float32)


@njit(cache=True, fastmath=True, nogil=True)
def _pick(lut, x):
    x = min(max(x, 0.0), 1.0) * (lut.shape[0] - 1)
    i = int(x)
    if i >= lut.shape[0] - 1:
        return lut[-1]
    return lut[i] + (lut[i + 1] - lut[i]) * (x - i)


@njit(cache=True, fastmath=True, nogil=True)
def _develop(a, out, tone, lin, gam, A, B, exposure, contrast, saturation, vig, reach, sr, sg, sb, black, gain, noise, amount, oy, ox):
    h, w = a.shape[0], a.shape[1]
    for y in range(h):
        ry = (y + 0.5 - h / 2) / (h / 2) * 0.75
        for x in range(w):
            rx = (x + 0.5 - w / 2) / (w / 2)
            t = (math.sqrt(rx * rx + ry * ry) - (1 - reach)) / reach / 1.25
            t = min(max(t, 0.0), 1.0)
            e = exposure * (1 - vig * t * t * (3 - 2 * t))
            r, g, b = max(a[y, x, 0], 0.0) * e, max(a[y, x, 1], 0.0) * e, max(a[y, x, 2], 0.0) * e
            c0 = A[0, 0] * r + A[0, 1] * g + A[0, 2] * b
            c1 = A[1, 0] * r + A[1, 1] * g + A[1, 2] * b
            c2 = A[2, 0] * r + A[2, 1] * g + A[2, 2] * b
            c0 = _pick(tone, (math.log2(max(c0, 1e-10)) + 12.47393) / 16.500009)
            c1 = _pick(tone, (math.log2(max(c1, 1e-10)) + 12.47393) / 16.500009)
            c2 = _pick(tone, (math.log2(max(c2, 1e-10)) + 12.47393) / 16.500009)
            c0, c1, c2 = c0 ** contrast, c1 ** contrast, c2 ** contrast
            m = 0.2126 * c0 + 0.7152 * c1 + 0.0722 * c2
            c0, c1, c2 = m + (c0 - m) * saturation, m + (c1 - m) * saturation, m + (c2 - m) * saturation
            c0, c1, c2 = _pick(lin, c0), _pick(lin, c1), _pick(lin, c2)
            r = _pick(gam, B[0, 0] * c0 + B[0, 1] * c1 + B[0, 2] * c2)
            g = _pick(gam, B[1, 0] * c0 + B[1, 1] * c1 + B[1, 2] * c2)
            b = _pick(gam, B[2, 0] * c0 + B[2, 1] * c1 + B[2, 2] * c2)
            m = 0.2126 * r + 0.7152 * g + 0.0722 * b
            low = min(m * 7, 1.0) * min(max(1 - m * 2.2, 0.0), 1.0)
            r, g, b = r + low * sr, g + low * sg, b + low * sb
            r, g, b = (r - black) * gain, (g - black) * gain, (b - black) * gain
            if amount > 0:
                n = noise[(y + oy) % noise.shape[0], (x + ox) % noise.shape[1]] * amount * math.sqrt(max(m, 0.0)) * max(1.25 - m, 0.15) * 1.7
                r, g, b = r + n, g + n, b + n
            out[y, x, 0], out[y, x, 1], out[y, x, 2] = min(max(r, 0.0), 1.0), min(max(g, 0.0), 1.0), min(max(b, 0.0), 1.0)


_noise = {}


def noise(w):
    if w not in _noise:
        import cv2

        rng = np.random.default_rng(3)
        n = 2048 if w > 2000 else 1024
        g = rng.normal(size=(n, n)).astype(np.float32)
        g = cv2.GaussianBlur(g, (0, 0), max(0.5, 1.35 * w / 3840), borderType=cv2.BORDER_REFLECT)
        _noise[w] = g / g.std()
    return _noise[w]


def develop(a, stops=0.0, contrast=1.16, saturation=1.08, glow=0.06, size=0.018, threshold=0.9, vig=0.35, reach=0.75, shadows=(-0.006, 0.0, 0.016), black=0.0, gain=1.0, grain=0.0, seed=0):
    """Linear light in, display values out. `a` is scene-linear Rec.709 float32."""
    a = np.ascontiguousarray(a, np.float32)
    if stops:
        a = a * np.float32(2.0 ** stops)
    if glow:
        a = grade.bloom(a, glow, size, threshold)
    out = np.empty_like(a)
    oy, ox = (int(v) for v in np.random.default_rng(seed).integers(0, 4096, 2))
    _develop(a, out, _tone, _to_lin, _to_gam, _A, _B, 1.0, contrast, saturation, vig, reach, *shadows, black, gain / (1 - black), noise(a.shape[1]), grain, oy, ox)
    return out


if __name__ == "__main__":
    import time

    rng = np.random.default_rng(0)
    a = np.exp(rng.normal(-2, 2, (270, 480, 3))).astype(np.float32)
    old = grade.finish(a, glow=0, vig=0, saturation=1.08)
    new = develop(a, glow=0, vig=0)
    print("largest difference from the plain version:", float(abs(old - new).max()))
    b = np.exp(rng.normal(-2, 1, (2160, 3840, 3))).astype(np.float32)
    for g in (0, 0.06):
        t = time.time()
        develop(b, glow=g, grain=0.013)
        print("4K frame, glow", g, round(time.time() - t, 2), "s")
