"""
The floor of the hall at the top of the page: real concrete at its true size, 1.2 m by 1.2 m.
Cut from Poly Haven's scan "granular concrete" (CC0, for any use) and joined to itself along seams that run between the pebbles.

    python ground.py [folder]      writes hall-ground.webp and hall-ground-sm.webp
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "floor")); sys.argv, args = sys.argv[:1], sys.argv[1:]
from textures import SOURCES, SCANS, fetch, to_linear, to_srgb, broad  # noqa: E402

OUT = Path(args[0]) if args else HERE.parents[1] / "public" / "textures"
SIZE, LAP = 2048, 192

def seam(cost):
    """The cheapest way from top to bottom, one step aside per row at most."""
    total = cost.copy()
    for y in range(1, len(cost)):
        total[y] += ndi.minimum_filter1d(total[y - 1], 3, mode="constant", cval=np.inf)
    x = int(total[-1].argmin()); path = [x]
    for y in range(len(cost) - 2, -1, -1):
        low = max(x - 1, 0); x = low + int(total[y, low:x + 2].argmin()); path.append(x)
    return np.array(path[::-1])

def wrap(a):
    """Lays the strip beyond the right edge over the left one, along a seam nobody sees."""
    n = a.shape[1] - LAP; ours, theirs = a[:, :LAP], a[:, n:]
    cut = seam(ndi.gaussian_filter(((ours - theirs) ** 2).sum(-1), 1.5))
    share = np.clip((np.arange(LAP)[None] - cut[:, None]) / 3 + 0.5, 0, 1)[..., None]
    return np.concatenate([theirs * (1 - share) + ours * share, a[:, LAP:n]], 1)

if __name__ == "__main__":
    fetch("paste"); whole = Image.open(SCANS / "paste.jpg").convert("RGB"); side = (SIZE + LAP) * 2
    a = to_linear(np.asarray(whole.crop((700, 1200, 700 + side, 1200 + side)).resize((SIZE + LAP,) * 2, Image.Resampling.BOX), np.float32) / 255).astype(np.float32)
    a = wrap(a); a = wrap(a.transpose(1, 0, 2)).transpose(1, 0, 2)
    # Shades wider than a hand would show that the tile repeats.
    light = a @ np.array([0.2126, 0.7152, 0.0722], np.float32); hue = a / np.maximum(light, 1e-4)[..., None]
    calm = lambda b: b / broad(b.astype(np.float32), 0.05)
    light = calm(light); hue = np.stack([calm(hue[..., c]) for c in range(3)], -1)
    # Mean of 0.18, so that the brightest pebble still fits.
    a = 0.18 * np.clip(1 + 1.35 * (light / light.mean() - 1), 0.05, 5)[..., None] * (1 + 0.6 * (hue - 1)); OUT.mkdir(parents=True, exist_ok=True)
    image = Image.fromarray((np.clip(to_srgb(a), 0, 1) * 255 + 0.5).astype(np.uint8)); print("mean", a.mean((0, 1)).round(3), "std", light.std().round(3))
    image.save(OUT / "hall-ground.webp", quality=66, method=6, use_sharp_yuv=True)
    image.resize((SIZE // 2,) * 2, Image.Resampling.BOX).save(OUT / "hall-ground-sm.webp", quality=62, method=6, use_sharp_yuv=True)
