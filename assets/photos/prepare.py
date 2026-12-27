"""
Photographs and logos from monoblok.com.tr, brought into the look of this site.
Run with Pillow and numpy:  python assets/photos/prepare.py <folder with the originals> [name ...]
The name "icons" makes the icons of the site from the official white logo in public/images.

Dark originals stay nearly as they are. Bright ones are printed down like night shots: less exposure, deeper
shadows with a trace of navy, quieter colours. Logos on white become soft white marks on nothing.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

root = Path(__file__).resolve().parents[2] / "public" / "photos"
E = "v5__expertise__"
P = "__storage__upload__files__publicpartners__"
D = "__storage__upload__files__publicbrand__dealers__"
B = "__storage__upload__files__publicbrand__"

# name: (original, exposure, colour, shade)
#   exposure  how much of the light is kept     colour  how much of the saturation
#   shade     (x, y, strength): where the light falls, the rest of the frame sinks away from there
photos = {
    "warehouse": ("v3__op__op-1.webp", 0.62, 0.8, (0.5, 0.35, 0.5)),
    "heavy-industry": ("v3__op__op-2.webp", 0.8, 0.8, None),
    "hangar": ("v3__op__op-3.webp", 0.95, 0.9, None),
    "public-hall": ("v3__op__op-4.webp", 0.2, 0.6, (0.6, 0.4, 0.7)),
    "deflectometer": ("v3__perf__perf-1.webp", 0.85, 0.85, None),
    "moisture-meter": ("v3__perf__perf-2.webp", 0.85, 0.85, None),
    "schmidt-hammer": ("v3__perf__perf-3.webp", 0.85, 0.85, None),
    "straightedge": ("v3__perf__perf-4.webp", 0.8, 0.85, None),
    "dark-floor": ("v3__perf__perf-5.webp", 0.85, 0.85, None),
    "bosphorus-bridge": ("v3__ref__ref-1.webp", 0.3, 0.75, (0.7, 0.5, 0.6)),
    "akasya": ("v3__ref__ref-2.webp", 0.5, 0.8, (0.65, 0.5, 0.4)),
    "istanbul-airport": ("v3__ref__ref-3.webp", 0.34, 0.8, (0.6, 0.6, 0.5)),
    "hayat-kimya": ("v3__ref__ref-4.webp", 0.5, 0.75, (0.5, 0.5, 0.4)),
    "turkish-cargo": ("v3__ref__ref-5.webp", 0.36, 0.8, (0.6, 0.5, 0.5)),
    "card-concrete": ("v3__cards__card-1.webp", 0.7, 0.8, None),
    "card-coating": ("v3__cards__card-2.webp", 0.75, 0.8, None),
    "card-gloss": ("v3__cards__card-3.webp", 0.7, 0.8, None),
    "card-polishing": ("v3__cards__card-4.webp", 0.7, 0.8, None),
    "card-racks": ("v3__cards__card-5.webp", 0.7, 0.8, None),
    "card-joint": ("v3__cards__card-6.webp", 0.6, 0.8, None),
    "card-measuring": ("v3__cards__card-7.webp", 0.7, 0.8, None),
    "xcoat-texture": ("v3__xcoat__xcoat-1.webp", 0.85, 0.8, None),
    "xcoat-plant": ("v3__xcoat__xcoat-2.webp", 0.85, 0.8, None),
    "xcoat-scrubber": ("v3__xcoat__xcoat-3.webp", 0.85, 0.8, None),
    "xcoat-drops": ("v3__xcoat__xcoat-4.webp", 0.85, 0.8, None),
    "xcoat-half": ("v3__xcoat__xcoat-5.webp", 0.8, 0.8, None),
    "xcoat-food": ("v3__xcoat__xcoat-6.webp", 0.42, 0.8, (0.55, 0.5, 0.4)),
    "xcoat-hall": (E + "monofloor-x-coat-dark-epoxy-hero.webp", 1.0, 0.9, None),
    "epoxy": (E + "endustriyel-zemin-kaplama-epoxy-application-hero.webp", 0.8, 0.36, None),
    "laser-screed": (E + "zemin-beton-imalati-laser-screed-hero.webp", 0.2, 0.7, (0.62, 0.55, 0.75)),
    "power-trowels": (E + "zemin-beton-imalati-power-trowel-hero-01.webp", 0.26, 0.7, (0.6, 0.62, 0.7)),
    "fresh-concrete": (E + "zbi-concrete-floor-band.webp", 0.24, 0.6, (0.5, 0.6, 0.6)),
    "polished-concrete": (E + "beton-zemin-parlatma-polished-concrete-hero.webp", 0.2, 0.6, (0.68, 0.6, 0.75)),
    "coating-work": (E + "kaplama-uygulama-01.webp", 0.3, 0.6, (0.55, 0.55, 0.65)),
    "coating-hall": (E + "kaplama-uygulama-02.webp", 0.3, 0.6, (0.55, 0.55, 0.65)),
    "narrow-aisle": (E + "duzeltme-photo-band-light.webp", 0.26, 0.6, (0.5, 0.5, 0.7)),
    "crack-repair": (E + "bakim-catlak-onarim-02.webp", 0.34, 0.65, (0.5, 0.55, 0.6)),
    "joint-repair": (E + "bakim-derz-onarim-01.webp", 0.34, 0.65, (0.5, 0.55, 0.6)),
    "renewed-hall": (E + "bakim-photo-band-light.webp", 0.2, 0.6, (0.55, 0.55, 0.7)),
    "instruments": (E + "performans-photo-band-light.webp", 0.24, 0.6, (0.55, 0.5, 0.7)),
    "partners/dramix": (P + "bekaert-panel.webp", 0.2, 0.7, (0.5, 0.45, 0.8)),
    "partners/adfil": (P + "adfil-panel.webp", 0.26, 0.5, (0.5, 0.7, 0.85)),
    "partners/permaban": (P + "permaban-panel.webp", 0.3, 0.55, (0.7, 0.6, 0.7)),
    "partners/rocland": (P + "rocland-panel.webp", 0.26, 0.55, (0.5, 0.55, 0.75)),
    "partners/perk": (P + "perk-panel.webp", 0.2, 0.55, (0.5, 0.6, 0.8)),
    "partners/rinol-drt-polish": (P + "rinol-drt-polish-panel.webp", 0.4, 0.5, (0.5, 0.45, 0.6)),
    "partners/rinol": (P + "rinol-panel.webp", 0.2, 0.6, (0.5, 0.5, 0.8)),
    "partners/rinol-crete": (P + "rinol-crete-panel.webp", 0.26, 0.55, (0.35, 0.6, 0.8)),
    "partners/monoblok-flooring-test-laboratuvar": (P + "monoblok-flooring-test-laboratuvar-panel.webp", 0.32, 0.45, (0.6, 0.45, 0.7)),
    "partners/monoblok-service": (P + "monoblok-service-panel.webp", 0.45, 0.6, (0.45, 0.5, 0.6)),
    "partners/perfector": (P + "perfector-panel.webp", 0.36, 0.6, (0.5, 0.5, 0.6)),
    "partners/joint-fighter": (P + "joint-fighter-panel.webp", 0.5, 0.7, (0.6, 0.5, 0.6)),
    "partners/barikell": (P + "barikell-panel.webp", 0.62, 0.8, "studio"),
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


def studio(light):
    """The ride-on trowel on its pale backdrop: what is pale and colourless goes dark, from the corner and in the gaps of its frame."""
    shown = display(light)
    level, colour = shown.mean(axis=2), shown.max(axis=2) - shown.min(axis=2)
    # A copy, because what comes from an array cannot be drawn on.
    pale = Image.fromarray(np.where((level > 0.5) & (colour < 0.075), 255, 0).astype(np.uint8)).copy()
    # The tread plate is as pale as the backdrop.
    ImageDraw.Draw(pale).rectangle((728, 548, 988, 716), fill=0)
    for start in ((0, 0), (768, 400), (955, 400), (660, 680), (1030, 675)):
        if pale.getpixel(start) == 255:
            ImageDraw.floodfill(pale, start, 128)
    front = Image.fromarray(np.where(np.asarray(pale) == 128, 0, 255).astype(np.uint8))
    front = front.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.1))
    front = (np.asarray(front, dtype=np.float64) / 255)[..., None]
    height, width = light.shape[:2]
    y, x = np.mgrid[0:height, 0:width]
    glow = np.exp(-(((x / width - 0.5) / 0.42) ** 2 + ((y / height - 0.62) / 0.4) ** 2))[..., None]
    return light * front + (0.003 + glow * np.array([0.012, 0.016, 0.025])) * (1 - front)


def grade(image, exposure, colour, shade):
    light = linear(np.asarray(image.convert("RGB"), dtype=np.float64) / 255)
    height, width = light.shape[:2]
    if shade == "studio":
        light = studio(light)
    elif shade:
        x0, y0, strength = shade
        y, x = np.mgrid[0:height, 0:width]
        away = np.hypot((x / width - x0) / 0.75, (y / height - y0) / 0.8)[..., None]
        light = light * (1 - strength * smooth(away))
    if exposure < 0.4 and shade != "studio":
        # Daylight has little contrast. Pulled apart around its brightest third, it reads as lamps at night.
        level = np.clip(grey(light), 1e-6, None)
        light = light * (level / 0.62) ** 0.75
        exposure *= 1.5
    light = light * exposure
    # A toe: what is dim already goes deeper. The brightest parts roll off instead of clipping.
    level = grey(light)
    light = light * (level / (level + 0.018)) ** 0.42
    light = light / (1 + 0.22 * light)
    level = grey(light)
    light = level + (light - level) * colour
    # A trace of navy in the shadows, none in the lights.
    light = light + np.array([0.0004, 0.0009, 0.0022]) * np.exp(-level / 0.02)
    out = np.clip(display(light), 0, 1)
    # Grain finer than one step of the scale keeps dark gradients from banding.
    out = out + np.random.default_rng(3).normal(0, 0.0035, (height, width, 1))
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


if __name__ == "__main__":
    originals, only = Path(sys.argv[1]), set(sys.argv[2:])
    for name, (source, *how) in photos.items():
        if only and name not in only:
            continue
        path = root / f"{name}.webp"
        path.parent.mkdir(parents=True, exist_ok=True)
        grade(Image.open(originals / source), *how).save(path, quality=80, method=6)
    for name, source in logos.items():
        if only and name not in only:
            continue
        path = root / "logos" / f"{name}.webp"
        path.parent.mkdir(parents=True, exist_ok=True)
        logo = Image.open(originals / source)
        logo = mark(rocland(logo) if name == "rocland" else logo)
        logo.thumbnail((640, 200), Image.LANCZOS)
        logo.save(path, quality=88, alpha_quality=92, method=6)
    if not only or "icons" in only:
        icons()
