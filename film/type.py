"""
Typography at full resolution. Text is drawn once with subpixel positions, then moves and focuses like the website's headlines:
it pulls into focus (blur to sharp), rises a little, and leaves by losing light.
"""
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
import skia

import logo as mark

FONTS = Path(__file__).resolve().parent / "fonts"


@lru_cache(None)
def face(name):
    made = skia.Typeface.MakeFromFile(str(FONTS / f"Archivo-{name}.ttf"))
    assert made, name
    return made


@lru_cache(None)
def font(name, size):
    f = skia.Font(face(name), size)
    f.setSubpixel(True)
    f.setEdging(skia.Font.Edging.kAntiAlias)
    f.setHinting(skia.FontHinting.kNone)
    return f


def width(text, name, size, spacing=0.0):
    """spacing is in em, as in CSS."""
    f = font(name, size)
    return sum(f.getWidths(f.textToGlyphs(text))) + spacing * size * (len(text) - 1)


@lru_cache(160)
def word(text, name, size, spacing=0.0, pad=0):
    """Coverage of one line, with `pad` pixels of room on every side. Returns the picture and the baseline's row."""
    f = font(name, size)
    w = int(np.ceil(width(text, name, size, spacing))) + 2 * pad
    up, down = int(size * 0.95) + pad, int(size * 0.32) + pad
    surface = skia.Surface(w, up + down)
    canvas = surface.getCanvas()
    canvas.clear(skia.ColorBLACK)
    paint = skia.Paint(AntiAlias=True, Color=skia.ColorWHITE)
    x = float(pad)
    for letter, advance in zip(text, f.getWidths(f.textToGlyphs(text))):
        canvas.drawString(letter, x, up, f, paint)
        x += advance + spacing * size
    return surface.toarray()[..., 0].astype(np.float32) / 255, up


@lru_cache(16)
def sign(parts, scale, pad=0):
    """The logo's parts, cropped to them."""
    boxes = [mark.path(p).getBounds() for p in parts]
    l, t = min(b.left() for b in boxes), min(b.top() for b in boxes)
    r, b = max(x.right() for x in boxes), max(x.bottom() for x in boxes)
    return mark.mask(parts, (r - l) * scale + 2 * pad, (b - t) * scale + 2 * pad, scale, pad - l * scale, pad - t * scale)


def put(picture, cover, x, y, colour=(0.93, 0.94, 0.96), alpha=1.0, blur=0.0, shade=0.0):
    """Lays a coverage mask on the picture at a fractional position. shade: soft darkness under the letters, for bright grounds."""
    if alpha <= 0.002:
        return picture
    pad = int(np.ceil(blur * 3)) + 2 if blur > 0.15 else 2
    if shade:
        pad = max(pad, int(cover.shape[0] * 0.9))
    c = cv2.copyMakeBorder(cover, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=0)
    fx, fy = x - np.floor(x), y - np.floor(y)
    if fx > 0.004 or fy > 0.004:
        c = cv2.warpAffine(c, np.float32([[1, 0, fx], [0, 1, fy]]), (c.shape[1], c.shape[0]), flags=cv2.INTER_LINEAR)
    if blur > 0.15:
        c = cv2.GaussianBlur(c, (0, 0), blur)
    x0, y0 = int(np.floor(x)) - pad, int(np.floor(y)) - pad
    h, w = picture.shape[:2]
    ax, ay, bx, by = max(0, x0), max(0, y0), min(w, x0 + c.shape[1]), min(h, y0 + c.shape[0])
    if ax >= bx or ay >= by:
        return picture
    part = picture[ay:by, ax:bx]
    m = c[ay - y0:by - y0, ax - x0:bx - x0]
    if shade:
        dark = cv2.GaussianBlur(c, (0, 0), cover.shape[0] * 0.28)[ay - y0:by - y0, ax - x0:bx - x0]
        part = part * (1 - np.clip(dark * 1.6, 0, 1) * shade * alpha)[..., None]
    m = (m * alpha)[..., None]
    picture[ay:by, ax:bx] = part * (1 - m) + np.array(colour, np.float32) * m
    return picture


def ease(t):
    """The website's curve: cubic-bezier(0.22, 0.8, 0.2, 1)."""
    t = float(np.clip(t, 0, 1))
    lo, hi = 0.0, 1.0
    for _ in range(18):
        u = (lo + hi) / 2
        x = 3 * (1 - u) ** 2 * u * 0.22 + 3 * (1 - u) * u * u * 0.2 + u ** 3
        lo, hi = (u, hi) if x < t else (lo, u)
    return 3 * (1 - u) ** 2 * u * 0.8 + 3 * (1 - u) * u * u + u ** 3


def focus(t, start, stop, into=0.9, out=0.45, rise=0.35, soft=0.16):
    """How a line stands at second t: alpha, blur and rise, the last two as shares of the letter size."""
    if t < start or t > stop:
        return 0.0, 0.0, 0.0
    k = ease((t - start) / into)
    alpha = min(1.0, (t - start) / (into * 0.45))
    alpha = alpha * alpha * (3 - 2 * alpha)
    blur = soft * (1 - k)
    left = (stop - t) / out
    if left < 1:
        k2 = 1 - left
        alpha *= (1 - k2 * k2 * (3 - 2 * k2))
        blur += soft * 0.35 * k2 * k2
    return alpha, blur, rise * (1 - k)


def line(picture, t, text, start, stop, x, y, size, name="Medium", spacing=0.0, anchor="left", colour=(0.93, 0.94, 0.96), alpha=1.0, shade=0.0, **how):
    """One line of text with its baseline at y. Positions are pixels of the picture."""
    a, b, r = focus(t, start, stop, **how)
    if a <= 0:
        return picture
    cover, up = word(text, name, size, spacing)
    x -= {"left": 0, "centre": cover.shape[1] / 2, "right": cover.shape[1]}[anchor]
    return put(picture, cover, x, y - up + r * size, colour, a * alpha, b * size, shade)
