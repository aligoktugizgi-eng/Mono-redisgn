"""
Turns what scene.py has rendered into the files of the website:

    public/textures/pour-wide-bare.avif     bare concrete in the hall. Light, not picture: see `pack`
    public/textures/pour-wide-mirror.avif   the hall in a level coat
    public/textures/pour-wide-light.avif    red: how much light falls on the floor. Green: where floor is to be seen
    -sm is for phones and small windows, -xl of the concrete for the largest screens. The still picture comes from render-still.mjs, as the page's own last frame.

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
# How wide each file is, and how finely it is stored. What lies out of focus needs less of both.
FILES = {
    "bare": {"-xl": (3840, 52), "": (2880, 56), "-sm": (1600, 54)},
    "mirror": {"": (2400, 64), "-sm": (1280, 60)},
    "light": {"": (1600, 64), "-sm": (800, 60)},
}
# The hall is made of greys, so its brightness is enough, and the film on the page turns the shadows to navy.
GREY = np.array([0.2126, 0.7152, 0.0722], np.float32)


def load(kind):
    image = bpy.data.images.load(str(FOLDER / f"{FRAME}-{kind}.exr"))
    image.colorspace_settings.name = "Non-Color"
    w, h = image.size
    data = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(data)
    bpy.data.images.remove(image)
    return data.reshape(h, w, 4)[::-1, :, :3] @ GREY


def glare(light):
    """What a lens adds around bright lamps."""
    unit = light.shape[1] / 3840
    bright = np.minimum(light, 20)
    return light + sum(gaussian_filter(bright, s * unit) * w for s, w in ((9, 0.035), (42, 0.016), (170, 0.010)))


def pack(light):
    """Light from 0 to about 40 into a channel, as finely as the eye sees it."""
    light = np.maximum(light, 0)
    return np.power(light / (light + 1), 1 / 2.4)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for kind, files in FILES.items():
        light = load(kind)
        if kind == "light":
            # Of a surface that throws half of it back.
            light = np.asarray(Image.fromarray(light / 0.5).resize((1600, round(1600 * light.shape[0] / light.shape[1])), Image.BICUBIC))
            floor = np.asarray(Image.fromarray(load("floor")).resize(light.shape[::-1], Image.BICUBIC))
            values = np.stack([pack(gaussian_filter(light, 5)), np.clip(floor, 0, 1), np.zeros_like(floor)], -1)
        else:
            values = pack(glare(light))
        whole = Image.fromarray(np.uint8(np.clip(values * 255 + np.random.default_rng(3).random(values.shape), 0, 255)))
        for name, (width, quality) in files.items():
            if FRAME == "tall":
                # A phone shows all of its width, and has at most 1300 pixels for it.
                if name == "-xl":
                    continue
                width = round(width * 0.47)
            size = (width, round(whole.height * width / whole.width))
            file = OUT / f"pour-{FRAME}-{kind}{name}.avif"
            whole.resize(size, Image.LANCZOS).save(file, quality=quality, subsampling="4:4:4" if kind == "light" else "4:0:0", speed=4)
            print(file.name, size, file.stat().st_size // 1024, "KB")


main()
