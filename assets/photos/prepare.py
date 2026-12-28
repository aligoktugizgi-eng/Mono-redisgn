"""
Photographs and logos from monoblok.com.tr, brought into the look of this site.
Run with Pillow, numpy and scipy:  python assets/photos/prepare.py <folder for the originals> [name ...]
What the folder does not hold yet is downloaded: the lossless files that the current site keeps beside its smaller ones.
The name "icons" makes the icons of the site from the official white logo in public/images.

Dark originals stay nearly as they are. Bright ones are printed as night shots, see night(). Logos on white become soft
white marks on nothing.
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation, binary_erosion, gaussian_filter, maximum_filter, minimum_filter, sobel, uniform_filter

root = Path(__file__).resolve().parents[2] / "public" / "photos"
site = "https://monoblok.com.tr/storage/upload/files/public/site-assets/monoblok/assets/"
E = "v5/expertise/"
P = "partners/"
D = "brand/dealers/"
B = "brand/"

# Dark originals. name: (original, exposure, colour, shade)
#   exposure  how much of the light is kept     colour  how much of the saturation
#   shade     (x, y, strength): where the light falls, the rest of the frame sinks away from there
photos = {
    "heavy-industry": ("v3/op/op-2.png", 0.8, 0.8, None),
    "hangar": ("v3/op/op-3.png", 0.95, 0.9, None),
    "deflectometer": ("v3/perf/perf-1.png", 0.85, 0.85, None),
    "moisture-meter": ("v3/perf/perf-2.png", 0.85, 0.85, None),
    "schmidt-hammer": ("v3/perf/perf-3.png", 0.85, 0.85, None),
    "straightedge": ("v3/perf/perf-4.png", 0.8, 0.85, None),
    "dark-floor": ("v3/perf/perf-5.png", 0.85, 0.85, None),
    "card-concrete": ("v3/cards/card-1.png", 0.7, 0.8, None),
    "card-coating": ("v3/cards/card-2.png", 0.75, 0.8, None),
    "card-gloss": ("v3/cards/card-3.png", 0.7, 0.8, None),
    "card-polishing": ("v3/cards/card-4.png", 0.7, 0.8, None),
    "card-racks": ("v3/cards/card-5.png", 0.7, 0.8, None),
    "card-joint": ("v3/cards/card-6.png", 0.6, 0.8, None),
    "card-measuring": ("v3/cards/card-7.png", 0.7, 0.8, None),
    "xcoat-texture": ("v3/xcoat/xcoat-1.png", 0.85, 0.8, None),
    "xcoat-plant": ("v3/xcoat/xcoat-2.png", 0.85, 0.8, None),
    "xcoat-scrubber": ("v3/xcoat/xcoat-3.png", 0.85, 0.8, None),
    "xcoat-drops": ("v3/xcoat/xcoat-4.png", 0.85, 0.8, None),
    "xcoat-half": ("v3/xcoat/xcoat-5.png", 0.8, 0.35, None),
    "xcoat-hall": (E + "monofloor-x-coat-dark-epoxy-hero.png", 1.0, 0.9, None),
    "epoxy": (E + "endustriyel-zemin-kaplama-epoxy-application-hero.png", 0.8, 0.36, None),
    "partners/rinol-drt-polish": (P + "rinol-drt-polish-panel.webp", 0.4, 0.2, (0.5, 0.3, 0.6)),
    "partners/joint-fighter": (P + "joint-fighter-panel.webp", 0.5, 0.3, (0.6, 0.5, 0.6)),
    "partners/barikell": (P + "barikell-panel.webp", 0.6, 0.72, "studio"),
}
# Bright originals. name: (original, level, colour, shade)
#   level     how bright the print is on average, from 0 to 1
nights = {
    "warehouse": ("v3/op/op-1.png", 0.2, 0.8, (0.5, 0.35, 0.4)),
    "public-hall": ("v3/op/op-4.png", 0.19, 0.6, (0.58, 0.45, 0.4)),
    "bosphorus-bridge": ("v3/ref/ref-1.png", 0.25, 0.8, (0.7, 0.5, 0.4)),
    "akasya": ("v3/ref/ref-2.png", 0.29, 0.72, (0.7, 0.6, 0.35)),
    "istanbul-airport": ("v3/ref/ref-3.png", 0.29, 0.7, (0.75, 0.62, 0.35)),
    "hayat-kimya": ("v3/ref/ref-4.png", 0.25, 0.75, (0.55, 0.62, 0.35)),
    "turkish-cargo": ("v3/ref/ref-5.png", 0.25, 0.75, (0.62, 0.5, 0.35)),
    "xcoat-food": ("v3/xcoat/xcoat-6.png", 0.24, 0.8, (0.55, 0.5, 0.4)),
    "laser-screed": (E + "zemin-beton-imalati-laser-screed-hero.png", 0.2, 0.7, (0.62, 0.55, 0.4)),
    "power-trowels": (E + "zemin-beton-imalati-power-trowel-hero-01.png", 0.16, 0.7, (0.6, 0.62, 0.4)),
    "fresh-concrete": (E + "zbi-concrete-floor-band.jpg", 0.22, 0.6, (0.5, 0.6, 0.4)),
    "polished-concrete": (E + "beton-zemin-parlatma-polished-concrete-hero.png", 0.18, 0.6, (0.68, 0.6, 0.4)),
    "coating-work": (E + "kaplama-uygulama-01.png", 0.21, 0.6, (0.55, 0.55, 0.4)),
    "coating-hall": (E + "kaplama-uygulama-02.png", 0.23, 0.6, (0.55, 0.55, 0.4)),
    "narrow-aisle": (E + "duzeltme-photo-band-light.png", 0.25, 0.6, (0.5, 0.5, 0.4)),
    "crack-repair": (E + "bakim-catlak-onarim-02.png", 0.2, 0.65, (0.5, 0.55, 0.4)),
    "joint-repair": (E + "bakim-derz-onarim-01.png", 0.23, 0.65, (0.5, 0.55, 0.4)),
    "renewed-hall": (E + "bakim-photo-band-light.png", 0.26, 0.6, (0.55, 0.55, 0.4)),
    "instruments": (E + "performans-photo-band-light.png", 0.29, 0.6, (0.55, 0.5, 0.4)),
    "partners/dramix": (P + "bekaert-panel.webp", 0.23, 0.7, (0.5, 0.45, 0.4)),
    "partners/adfil": (P + "adfil-panel.webp", 0.23, 0.6, (0.5, 0.7, 0.4)),
    "partners/permaban": (P + "permaban-panel.webp", 0.22, 0.6, (0.7, 0.6, 0.4)),
    "partners/rocland": (P + "rocland-panel.webp", 0.2, 0.6, (0.5, 0.55, 0.4)),
    "partners/perk": (P + "perk-panel.webp", 0.25, 0.6, (0.5, 0.6, 0.4)),
    "partners/rinol": (P + "rinol-panel.webp", 0.25, 0.6, (0.5, 0.5, 0.4)),
    "partners/rinol-crete": (P + "rinol-crete-panel.webp", 0.24, 0.6, (0.35, 0.6, 0.4)),
    "partners/monoblok-flooring-test-laboratuvar": (P + "monoblok-flooring-test-laboratuvar-panel.webp", 0.22, 0.6, (0.6, 0.45, 0.4)),
    "partners/monoblok-service": (P + "monoblok-service-panel.webp", 0.26, 0.6, (0.45, 0.5, 0.4)),
    "partners/perfector": (P + "perfector-panel.webp", 0.2, 0.6, (0.5, 0.5, 0.4)),
}
logos = {
    "dramix": D + "bekaert.png", "adfil": D + "adfil.png", "permaban": D + "permaban.png", "rocland": D + "rocland.png",
    "perk": D + "perk.png", "rinol-drt-polish": D + "rinol-drt-polish.png", "rinol": D + "rinol.png",
    "rinol-crete": D + "rinol-crete.png", "monoblok-flooring-test-laboratuvar": D + "monoblok-flooring-test-laboratuvar.png",
    "monoblok-service": D + "monoblok-service.png", "perfector": D + "perfector.png", "joint-fighter": D + "joint-fighter.png",
    "barikell": D + "barikell.png", "perfector-brand": B + "perfector-logo.png", "scientific-floor": B + "scientific-floor-logo.png",
}

linear = lambda v: np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)
display = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.clip(v, 0, None) ** (1 / 2.4) - 0.055)
smooth = lambda v: (t := np.clip(v, 0, 1)) * t * (3 - 2 * t)
grey = lambda v: (v @ np.array([0.2126, 0.7152, 0.0722]))[..., None]


# The ride-on trowel in its file, in pixels: pale parts of it that would pass for the backdrop, and the hose above its canister.
PALE = [
    [(641, 335), (715, 335), (717, 490), (649, 493), (643, 410)],
    [(740, 548), (975, 548), (990, 711), (727, 711)],
    [(552, 396), (586, 392), (590, 411), (568, 419), (551, 413)],
    [(1146, 392), (1184, 392), (1184, 412), (1149, 413)],
    [(958, 408), (1000, 408), (1000, 550), (958, 550)],
    [(488, 524), (552, 524), (552, 550), (530, 560), (489, 571)],
]
HOSE = [(626, 318), (632, 308), (650, 301), (663, 305), (671, 316), (674, 324)]
# One point in each gap of its frame. The rest of the backdrop is reached from the corner.
GAPS = [(0, 0), (548, 277), (650, 318), (768, 370), (955, 370), (1117, 355), (1050, 650), (660, 680)]


def studio(light):
    """
    The ride-on trowel, cut from its pale backdrop and lit from the left on a dark polished floor. Its file ends in the
    middle of the engine, so that side of it stays in the dark. It stands to the right, where no title runs over it.
    """
    shown = display(light)
    height, width = shown.shape[:2]
    keep = Image.new("L", (width, height), 0)
    for corners in PALE:
        ImageDraw.Draw(keep).polygon(corners, fill=255)
    ImageDraw.Draw(keep).line(HOSE, fill=255, width=6, joint="curve")
    keep = np.asarray(keep) > 0
    level, colour = shown.mean(axis=2), shown.max(axis=2) - shown.min(axis=2)
    # A copy, because what comes from an array cannot be drawn on.
    pale = Image.fromarray(np.where((level > 0.5) & (colour < 0.075) & ~keep, 255, 0).astype(np.uint8)).copy()
    for start in GAPS:
        if pale.getpixel(start) == 255:
            ImageDraw.floodfill(pale, start, 128)
    behind = np.asarray(pale) == 128
    # The backdrop is smooth. What differs from it near its border is machine, down to single wires.
    sure = binary_erosion(behind, iterations=2).astype(np.float64)
    weight = gaussian_filter(sure, 9) + 1e-6
    backdrop = np.stack([gaussian_filter(shown[..., c] * sure, 9) / weight for c in range(3)], axis=-1)
    apart = smooth((np.abs(shown - backdrop).max(axis=2) - 0.03) / 0.12)
    front = np.where(binary_dilation(behind, iterations=2) & ~keep, apart, 1.0)
    front = np.clip(gaussian_filter(front, 0.6) * 1.35 - 0.35, 0, 1)[..., None]
    machine = np.clip((shown - (1 - front) * backdrop) / np.maximum(front, 0.2), 0, 1)

    left, top, right, foot = 420, 220, 1184, 740
    x = np.arange(left, right)[None, :, None]
    lamp = 0.04 + 0.96 * smooth((right - 6 - x) / 250)
    machine, front = linear(machine[top:foot, left:right]) * lamp, front[top:foot, left:right] * smooth((right - 2 - x) / 60)
    out = np.empty((1180, 1888, 3))
    y, x = np.mgrid[0:1180, 0:1888]
    out[:] = np.array([0.0028, 0.0030, 0.0036]) + np.exp(-(((x - 1180) / 520) ** 2 + ((y - 868) / 150) ** 2))[..., None] * np.array([0.011, 0.0125, 0.0155])
    x, y = 880, 328
    base = y + 722 - top
    size = min(1180 - base, 240)
    mirrored = (machine * front)[722 - top - size : 722 - top][::-1]
    mirrored = np.stack([gaussian_filter(mirrored[..., c], (7, 3)) for c in range(3)], axis=-1)
    out[base : base + size, x : x + right - left] += mirrored * 0.11 * np.linspace(1, 0, size)[:, None, None] ** 1.6
    place = out[y : y + foot - top, x : x + right - left]
    place[:] = place * (1 - front) + machine * front
    return out


def original(folder, name):
    file = folder / name.replace("/", "__")
    if not file.exists():
        with urlopen(Request(site + name, headers={"User-Agent": "Mozilla/5.0"})) as answer:
            file.write_bytes(answer.read())
    return Image.open(file)


def enlarge(shown, times):
    """
    For large and dense screens, which would do it themselves and leave it soft. Nothing is invented: edges get their
    contrast back, never beyond what lies around them, so that none gets a halo. Even surfaces get calmer instead: the
    finest pattern the originals have there is what their compression left behind.
    """
    height, width = shown.shape[:2]
    size = (round(width * times), round(height * times))
    large = np.stack([np.asarray(Image.fromarray(shown[..., c].astype(np.float32)).resize(size, Image.LANCZOS)) for c in range(3)], axis=-1)
    level = grey(large)[..., 0]
    soft = gaussian_filter(level, 0.75 * times)
    fine = level - soft
    # Along an edge the light changes in one direction, in a pattern in all of them.
    x, y = sobel(level, 1), sobel(level, 0)
    xx, xy, yy = (gaussian_filter(v, 2 * times) for v in (x * x, x * y, y * y))
    straight = np.sqrt((xx - yy) ** 2 + 4 * xy * xy) / (xx + yy + 1e-5)
    edges = smooth((np.sqrt(gaussian_filter(fine * fine, 2 * times)) * (0.35 + 1.3 * straight) - 0.01) / 0.012)
    crisp = soft + fine * (0.6 + 1.3 * edges)
    crisp = np.clip(crisp, minimum_filter(level, 3) - 0.01, maximum_filter(level, 3) + 0.01)
    return large + (crisp - level)[..., None]


def sink(light, shade):
    x0, y0, strength = shade
    height, width = light.shape[:2]
    y, x = np.mgrid[0:height, 0:width]
    return light * (1 - strength * smooth(np.hypot((x / width - x0) / 0.75, (y / height - y0) / 0.8)))[..., None]


def even(level, radius, edge=0.35):
    """The light without its texture: smooth within a surface, sharp where one ends (a guided filter)."""
    mean = lambda v: uniform_filter(v, 2 * radius + 1, mode="nearest")
    middle = mean(level)
    spread = mean(level * level) - middle * middle
    kept = spread / (spread + edge * edge)
    return mean(kept) * level + mean(middle - kept * middle)


def night(image, level, colour, shade):
    """
    Day for night. Printed down evenly, daylight turns grey: so every stop below the brightest lights falls further than one
    stop, until the print is as bright on average as `level`. Windows, lamps and wet floors stay bright and all else goes dark.
    Texture is left out of that, because it is no matter of light. Lamplight keeps its colour, the sky loses some.
    """
    light = sink(linear(np.asarray(image.convert("RGB"), dtype=np.float64) / 255), shade)
    stops = np.log2(np.clip(grey(light)[..., 0], 1e-5, None))
    base = even(stops, max(4, light.shape[1] // 60))
    white = np.percentile(base, 99.3)

    def printed(pick, deep, high):
        out = light[pick] * 2 ** (np.log2(high) + (base[pick] - white) * deep + (stops - base)[pick] * 1.25 - stops[pick])[..., None]
        value = grey(out)
        out = out * (value / (value + 0.006)) ** 0.5
        # The brightest parts roll off instead of clipping.
        return np.where(out > 0.5, 0.5 + (1 - np.exp(-(out - 0.5) / 0.4)) * 0.4, out)

    few, every = (slice(None, None, 4),) * 2, (slice(None),) * 2
    low, top, high = 1.0, 2.6, 0.6
    for _ in range(9):
        deep = (low + top) / 2
        low, top = (deep, top) if display(printed(few, deep, high)).mean() > level else (low, deep)
    while high > 0.2 and display(printed(few, deep, high)).mean() > level * 1.02:
        high *= 0.96
    light = printed(every, deep, high)
    value = grey(light)
    lamps = smooth((light[..., :1] - light[..., 2:]) / (value + 1e-4) * 1.6) * smooth((colour - 0.6) / 0.1)
    return finish(value + (light - value) * (colour + (1 - colour) * lamps))


def grade(image, exposure, colour, shade):
    light = linear(np.asarray(image.convert("RGB"), dtype=np.float64) / 255)
    if shade == "studio":
        light = studio(light)
    elif shade:
        light = sink(light, shade)
    light = light * exposure
    # A toe: what is dim already goes deeper. The brightest parts roll off instead of clipping.
    level = grey(light)
    light = light * (level / (level + 0.018)) ** 0.42
    light = light / (1 + 0.22 * light)
    level = grey(light)
    return finish(level + (light - level) * colour)


def finish(light):
    # A trace of navy in the shadows, none in the lights.
    light = light + np.array([0.0004, 0.0009, 0.0022]) * np.exp(-grey(light) / 0.02)
    out = enlarge(np.clip(display(light), 0, 1), 2 if light.shape[1] < 600 else 1.5)
    # Grain as fine as one step of the scale keeps dark gradients from banding.
    out = out + np.random.default_rng(3).normal(0, 0.004, (*out.shape[:2], 1))
    return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8))


def rocland(image):
    """The file ends in the middle of the last stroke of its wordmark, next to a scrap of another word. The scrap goes, the stroke is finished."""
    image = image.convert("RGB").crop((318, 50, 722, 512))
    whole = Image.new("RGB", (image.width, image.height + 7), "white")
    whole.paste(image, (0, 0))
    whole.paste(image.crop((0, image.height - 2, image.width, image.height - 1)).resize((image.width, 7)), (0, image.height))
    return whole


def mark(image):
    """Ink on white becomes soft white on nothing, cropped to the mark. A logo that is transparent already only changes colour."""
    if image.mode == "RGBA" and image.getextrema()[3][0] < 10:
        alpha = np.asarray(image, dtype=np.float64)[..., 3] / 255
    else:
        ink = 1 - np.asarray(image.convert("RGB"), dtype=np.float64).min(axis=2) / 255
        alpha = smooth((ink - 0.06) / 0.62)
    solid = np.argwhere(alpha > 0.2)
    (top, left), (bottom, right) = solid.min(axis=0), solid.max(axis=0) + 1
    alpha = alpha[top:bottom, left:right]
    out = np.empty((*alpha.shape, 4), dtype=np.uint8)
    out[..., :3] = (233, 234, 236)
    out[..., 3] = (alpha * 255 + 0.5).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def icons():
    """The ring of the logo on near-black: src/app/icon.png for browsers, and apple-icon.png for the home screen of a phone."""
    logo = Image.open(root.parent / "images" / "monoblok-logo-white.png").convert("RGBA")
    ring = logo.crop((0, 0, 78, 77))
    for name, size, across in (("icon", 96, 78), ("apple-icon", 180, 122)):
        icon = Image.new("RGBA", (size, size), (10, 10, 10, 255))
        scaled = ring if across == ring.width else ring.resize((across, round(across * ring.height / ring.width)), Image.LANCZOS)
        icon.alpha_composite(scaled, ((size - scaled.width) // 2, (size - scaled.height) // 2))
        icon.convert("RGB").save(root.parents[1] / "src" / "app" / f"{name}.png", optimize=True)


def photo(folder, name):
    source, *how = photos.get(name) or nights[name]
    path = root / f"{name}.webp"
    path.parent.mkdir(parents=True, exist_ok=True)
    # Visitors get smaller files made from this one, see assets/pictures.mjs. So it keeps nearly everything.
    (grade if name in photos else night)(original(folder, source), *how).save(path, quality=93, method=6)


def logo(folder, name):
    path = root / "logos" / f"{name}.webp"
    path.parent.mkdir(parents=True, exist_ok=True)
    picture = original(folder, logos[name])
    picture = mark(rocland(picture) if name == "rocland" else picture)
    picture.thumbnail((640, 200), Image.LANCZOS)
    picture.save(path, quality=88, alpha_quality=92, method=6)


if __name__ == "__main__":
    folder, only = Path(sys.argv[1]), set(sys.argv[2:])
    folder.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor() as workers:
        jobs = [workers.submit(make, folder, name) for make, names in ((photo, {**photos, **nights}), (logo, logos)) for name in names if not only or name in only]
        for job in jobs:
            job.result()
    if not only or "icons" in only:
        icons()
