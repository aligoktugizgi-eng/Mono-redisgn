"""
Surface of the floor that statements are painted on. From "concrete floor worn 001" by Poly Haven, CC0: a real industrial
floor, 3 m by 3 m, worn smooth. Fetch its 8K maps as diff.jpg, nor_gl.jpg and rough.jpg into scans/, which git leaves out:
https://polyhaven.com/a/concrete_floor_worn_001

    python assets/marking/surface.py

marking.avif     1.5 m of it, without a seam. Red and blue hold which way the surface leans, green how worn it is.
marking-grain.avif     19 cm of nothing but its grain, which the page lays over the first at the full sharpness of the screen.
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

Image.MAX_IMAGE_PIXELS = None
HERE = Path(__file__).parent
OUT = HERE.parents[1] / "public" / "textures"


def load(name, box, mode="RGB"):
    return np.asarray(Image.open(HERE / "scans" / f"{name}.jpg").crop(box).convert(mode)).astype(np.float32) / 255


def seamless(a, size):
    """Lets what lies beyond the right and lower edge fade into the left and upper one."""
    over = a.shape[0] - size
    ramp = np.linspace(0, 1, over, dtype=np.float32)
    for _ in range(2):
        share = ramp.reshape((-1,) + (1,) * (a.ndim - 1))
        # Keeps the contrast of what is mixed.
        mixed = a[:over] * share + a[size:] * (1 - share)
        mean = a.mean((0, 1))
        mixed = mean + (mixed - mean) / np.sqrt(share**2 + (1 - share) ** 2)
        a = np.concatenate([mixed, a[over:size]]).swapaxes(0, 1)
    return a


def shrink(a, by):
    return a.reshape(a.shape[0] // by, by, a.shape[1] // by, by, -1).mean((1, 3))


def lean(box):
    """Which way the surface leans, without what the whole scan leans."""
    n = load("nor_gl", box) * 2 - 1
    n = n[..., :2] / np.maximum(n[..., 2:], 0.2)
    return n - n.mean((0, 1))


def without_grain(a, strength=2.2):
    """Leaves the scratches and takes the grain between them away, which has a picture of its own and fills most of a file."""
    soft = gaussian_filter(a, (2.5, 2.5, 0))
    fine = a - soft
    # Half of all values lie within 0.67 times the spread of the grain.
    limit = np.median(np.abs(fine), (0, 1)) / 0.67 * strength
    return soft + np.sign(fine) * np.maximum(np.abs(fine) - limit, 0)


def save(a, name, quality):
    noise = (np.random.default_rng(3).random(a.shape) - 0.5) / 255
    image = Image.fromarray((np.clip(a + noise, 0, 1) * 255 + 0.5).astype(np.uint8))
    path = OUT / f"{name}.avif"
    image.save(path, quality=quality, subsampling="4:4:4", speed=3)
    print(name, image.size, path.stat().st_size // 1024, "KB")


def main():
    left, top, size, over = 0, 3696, 4096, 400
    box = (left, top, left + size + over, top + size + over)
    leans = seamless(lean(box), size)
    wear = seamless(load("rough", box, "L")[..., None], size)
    print("lean", leans.std((0, 1)), "wear", wear.mean(), wear.std())
    whole = np.concatenate([leans[..., :1] / LEAN + 0.5, (wear - wear.mean()) / WEAR + 0.4, leans[..., 1:] / LEAN + 0.5], -1)
    save(without_grain(shrink(whole, 2)), "marking", 58)
    save(without_grain(shrink(whole, 4), 1.2), "marking-sm", 56)

    box = (4300, 3080, 4300 + 512 + 96, 3080 + 512 + 96)
    grain = lean(box)
    # Only the grain. What is larger would show where the piece begins again.
    grain -= gaussian_filter(grain, (14, 14, 0))
    grain = seamless(grain, 512)
    print("grain", grain.std((0, 1)))
    save(np.concatenate([grain[..., :1] / LEAN + 0.5, np.full_like(grain[..., :1], 0.5), grain[..., 1:] / LEAN + 0.5], -1), "marking-grain", 60)


# What the full range of a channel stands for.
LEAN = 0.6
WEAR = 0.5

if __name__ == "__main__":
    main()
