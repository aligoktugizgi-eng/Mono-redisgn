"""
Turns what scene.py has rendered into the files of the website:

    public/textures/pour-wide-bare.avif     bare concrete in the hall. Light, not picture: see `pack`
    public/textures/pour-wide-mirror.avif   the hall in a level coat
    public/textures/pour-wide-light.avif    how much light falls on the floor
    -sm is for phones and small windows. The still picture comes from render-still.mjs, as the page's own last frame.

    python develop.py wide out              # framing, folder with the renders

`src/components/three/pour/pour.ts` reads them.
"""
import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

given = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
FRAME, FOLDER = given[0], Path(given[1]).resolve()
OUT = Path(given[2]).resolve() if len(given) > 2 else Path(__file__).resolve().parents[2] / "public" / "textures"
# The widest file of each picture, and how finely it is stored. What lies out of focus needs less of both.
FILES = {"bare": (2880, 1440, 58, 52), "mirror": (2400, 1280, 62, 58), "light": (480, 240, 80, 80)}


def load(kind):
    image = bpy.data.images.load(str(FOLDER / f"{FRAME}-{kind}.exr"))
    image.colorspace_settings.name = "Non-Color"
    w, h = image.size
    data = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(data)
    bpy.data.images.remove(image)
    return data.reshape(h, w, 4)[::-1, :, :3].copy()


def glare(light):
    """What a lens adds around bright lamps."""
    unit = light.shape[1] / 3840
    bright = np.minimum(light, 20)
    return light + sum(gaussian_filter(bright, (s * unit, s * unit, 0)) * w for s, w in ((9, 0.035), (42, 0.016), (170, 0.010)))


def pack(light):
    """Light from 0 to about 40 into a channel, as finely as the eye sees it."""
    light = np.maximum(light, 0)
    return np.power(light / (light + 1), 1 / 2.4)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for kind, (large, small, fine, less) in FILES.items():
        light = load(kind)
        if kind == "light":
            # Of a surface that throws half of it back. Without the noise and the edges of what stands on the floor.
            light = gaussian_filter(light / 0.5, (2, 2, 0))
        else:
            light = glare(light)
        whole = Image.fromarray(np.uint8(np.clip(pack(light) * 255 + np.random.default_rng(3).random(light.shape), 0, 255)))
        for width, quality, name in ((large, fine, ""), (small, less, "-sm")):
            width = min(width, whole.width) if FRAME == "wide" else min(round(width * 0.45), whole.width)
            size = (width, round(whole.height * width / whole.width))
            file = OUT / f"pour-{FRAME}-{kind}{name}.avif"
            if kind == "light" and name:
                continue
            whole.resize(size, Image.LANCZOS).save(file, quality=quality, subsampling="4:4:4" if kind != "bare" else "4:2:0", speed=4)
            print(file.name, size, file.stat().st_size // 1024, "KB")


main()
