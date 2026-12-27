"""
From scene-linear light to the picture of the film: exposure, bloom, a film curve, colour, vignette, grain.
All in float, 4K friendly. `finish` returns display values 0..1 (gamma encoded), still in float for 10-bit output.
"""
import os

import cv2
import numpy as np

cv2.setNumThreads(int(os.environ.get("GRADE_THREADS", "1")))

# AgX by Troy Sobotka, in the compact form that three.js uses.
_in = np.array([[0.856627153315983, 0.0951212405381588, 0.0482516061458583], [0.137318972929847, 0.761241990602591, 0.101439036467562], [0.11189821299995, 0.0767994186031903, 0.811302368396859]], np.float32)
_out = np.array([[1.1271005818144368, -0.11060664309660323, -0.016493938717834573], [-0.1413297634984383, 1.157823702216272, -0.016493938717834257], [-0.14132976349843826, -0.11060664309660294, 1.2519364065950405]], np.float32)
_to2020 = np.array([[0.6274, 0.3293, 0.0433], [0.0691, 0.9195, 0.0113], [0.0164, 0.0880, 0.8956]], np.float32)
_to709 = np.array([[1.6605, -0.5876, -0.0728], [-0.1246, 1.1329, -0.0083], [-0.0182, -0.1006, 1.1187]], np.float32)
_lut_size = 4096


def _curve(x):
    x2 = x * x
    x4 = x2 * x2
    return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232


_grid = np.linspace(0, 1, _lut_size, dtype=np.float32)
_tone = _curve(_grid).astype(np.float32)


def _mul(a, m):
    return cv2.transform(a, m)


def luma(a):
    return a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722


def film_curve(a, contrast=1.16, saturation=1.10):
    """Linear Rec.709 in, gamma encoded Rec.709 out."""
    a = _mul(_mul(np.maximum(a, 0), _to2020), _in)
    a = np.log2(np.maximum(a, 1e-10))
    a = np.clip((a + 12.47393) / (4.026069 + 12.47393), 0, 1)
    a = np.interp(a, _grid, _tone).astype(np.float32)
    a = np.maximum(a, 0) ** contrast
    grey = luma(a)[..., None]
    a = grey + (a - grey) * saturation
    a = _mul(np.maximum(a, 0) ** 2.2, _out)
    return np.clip(_mul(a, _to709), 0, 1) ** (1 / 2.2)


def bloom(a, amount=0.06, size=0.018, threshold=0.9):
    """Light spreads in a lens: a tight glow, and a wide veil that is a little blue."""
    if amount <= 0:
        return a
    h, w = a.shape[:2]
    small = cv2.resize(a, (w // 4, h // 4), interpolation=cv2.INTER_AREA)
    peak = small.max(-1, keepdims=True)
    hot = small * (np.clip(peak - threshold, 0, None) / np.maximum(peak, 1e-4))
    hot = np.minimum(hot, 14)
    tight = cv2.GaussianBlur(hot, (0, 0), size * w / 4 * 0.35)
    wide = cv2.GaussianBlur(cv2.resize(hot, (w // 16, h // 16), interpolation=cv2.INTER_AREA), (0, 0), size * w / 16 * 2.6)
    wide = cv2.resize(wide, (w // 4, h // 4), interpolation=cv2.INTER_CUBIC)
    veil = tight * 0.55 + wide * np.array([0.38, 0.45, 0.62], np.float32)
    return a + cv2.resize(veil, (w, h), interpolation=cv2.INTER_LINEAR) * amount


_vignettes = {}


def vignette(shape, amount=0.35, reach=0.75):
    key = (shape[0], shape[1], amount, reach)
    if key not in _vignettes:
        h, w = shape[:2]
        y, x = np.mgrid[0:h, 0:w].astype(np.float32)
        r = np.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2) * 0.75)
        t = np.clip((r - (1 - reach)) / reach / 1.25, 0, 1)
        _vignettes[key] = (1 - amount * t * t * (3 - 2 * t))[..., None].astype(np.float32)
    return _vignettes[key]


def split_tone(a, shadows=(-0.006, 0.000, 0.016), lights=(0.004, 0.001, -0.006)):
    """Navy lives in the shadows only; pure black stays black."""
    y = luma(a)[..., None]
    low = np.clip(y * 7, 0, 1) * np.clip(1 - y * 2.2, 0, 1)
    high = np.clip((y - 0.45) * 1.8, 0, 1)
    return a + low * np.array(shadows, np.float32) + high * np.array(lights, np.float32)


def finish(a, exposure=0.0, contrast=1.16, saturation=1.10, glow=0.06, glow_size=0.018, threshold=0.9, vig=0.35, shadows=(-0.006, 0.0, 0.016), black=0.0, gain=1.0):
    a = a.astype(np.float32, copy=False)
    if exposure:
        a = a * np.float32(2.0 ** exposure)
    a = bloom(a, glow, glow_size, threshold)
    if vig:
        a = a * vignette(a.shape, vig)
    a = film_curve(a, contrast, saturation)
    a = split_tone(a, shadows)
    if black or gain != 1:
        a = (a - black) * (gain / (1 - black))
    return np.clip(a, 0, 1)


_grain = None


def grain(a, seed, amount=0.013, size=1.35):
    """Film grain, strongest in the lower mid tones and gone in pure black."""
    global _grain
    h, w = a.shape[:2]
    if _grain is None or _grain.shape[0] < h + 256:
        rng = np.random.default_rng(3)
        g = rng.normal(size=(h + 256, w + 256)).astype(np.float32)
        g = cv2.GaussianBlur(g, (0, 0), size * w / 3840)
        _grain = g / g.std()
    rng = np.random.default_rng(seed)
    y0, x0 = rng.integers(0, 256, 2)
    g = _grain[y0:y0 + h, x0:x0 + w]
    if rng.random() < 0.5:
        g = g[:, ::-1]
    y = luma(a)
    weight = np.sqrt(np.clip(y, 0, 1)) * np.clip(1.25 - y, 0.15, 1) * 1.7
    return np.clip(a + (g * weight * amount)[..., None], 0, 1)


def enlarge(a, w, h):
    """Upscale in a log space, so bright edges do not ring."""
    if a.shape[1] == w:
        return a
    b = np.log2(np.maximum(a, 0) + 2 ** -9)
    lo, hi = b.min(), b.max()
    b = cv2.resize(b, (w, h), interpolation=cv2.INTER_LANCZOS4)
    return np.maximum(np.exp2(np.clip(b, lo, hi)) - 2 ** -9, 0)


def read(path):
    import OpenEXR

    with OpenEXR.File(str(path)) as f:
        c = f.channels()
        a = c["RGB"].pixels if "RGB" in c else np.stack([c[k].pixels for k in "RGB"], -1)
    return np.nan_to_num(np.asarray(a, np.float32), nan=0.0, posinf=60.0, neginf=0.0)


def write(path, a):
    cv2.imwrite(str(path), (np.clip(a, 0, 1)[..., ::-1] * 255 + 0.5).astype(np.uint8))


if __name__ == "__main__":
    # grade.py out.jpg columns width file.exr ... [key=value ...]
    import sys

    from PIL import Image

    out, cols, width = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
    files = [x for x in sys.argv[4:] if "=" not in x]
    options = {k: float(v) for k, v in (x.split("=") for x in sys.argv[4:] if "=" in x)}
    shots = []
    for f in files:
        a = finish(read(f), **options)
        a = cv2.resize(a, (width, round(width * a.shape[0] / a.shape[1])), interpolation=cv2.INTER_AREA)
        a8 = (a * 255 + 0.5).astype(np.uint8).copy()
        if len(files) > 1:
            cv2.putText(a8, os.path.basename(f)[:-4], (10, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (150, 160, 180), 1, cv2.LINE_AA)
        shots.append(a8)
    rows = -(-len(shots) // cols)
    h = shots[0].shape[0]
    sheet = np.zeros((rows * h, cols * width, 3), np.uint8)
    for i, s in enumerate(shots):
        sheet[i // cols * h:i // cols * h + s.shape[0], i % cols * width:i % cols * width + width] = s
    Image.fromarray(sheet).save(out, quality=92)
