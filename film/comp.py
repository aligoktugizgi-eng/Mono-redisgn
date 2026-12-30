"""
The edit. frame(t) returns the finished picture at second t, any size; 3840 wide is the master.
    python comp.py still WIDTH out.jpg t [t ...]        contact sheet of finished frames
    python comp.py part WIDTH first last clean.mov subtitled.mov        a stretch of the film, used by export.py
"""
import json
import math
import os
import subprocess
import sys
import time
from functools import lru_cache
from pathlib import Path

import cv2
import fast  # noqa: F401
import numpy as np

import cut
import grade
import type as ty
from space import Space, room, tidy
from tone import develop

HERE = Path(__file__).resolve().parent
WORK = HERE.parent
cv2.setNumThreads(int(os.environ.get("GRADE_THREADS", "1")))
WHITE, SOFT, DIM = (0.914, 0.918, 0.925), (0.72, 0.735, 0.765), (0.50, 0.52, 0.56)
SUBTITLES = os.environ.get("SUBS", "1") == "1"


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a))) if b != a else float(x >= b)
    return t * t * (3 - 2 * t)


def ease(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * t * (t * (6 * t - 15) + 10)


def mix(a, b, t):
    return a + (b - a) * t


def strike(t, nervous=1.0):
    """A big lamp switching on: a flash, a dip, then steady light."""
    if t < 0:
        return 0.0
    keys = [(0, 0), (0.03, 0.75), (0.07, 0.75), (0.09, 0.12), (0.15, 0.10), (0.18, 1.18), (0.30, 1.0)]
    if nervous < 0.5:
        keys = [(0, 0), (0.05, 1.12), (0.18, 1.0)]
    return float(np.interp(t, *zip(*keys)))


# ---------------------------------------------------------------------------------------------- pictures with movable light
class Pack:
    def __init__(self, name, width):
        self.folder = WORK / "pack" / name
        self.names = json.loads((self.folder / "names.json").read_text())
        full = np.load(self.folder / f"{self.names[0]}.npy", mmap_mode="r")
        self.small = width < full.shape[1] * 0.6
        self.size = (round(width * full.shape[0] / full.shape[1]), width) if self.small else full.shape[:2]
        self.maps = {}
        d = self.folder / "depth.npy"
        self.depth = tidy(np.load(d)) if d.exists() else None
        self.strips = [n for n in self.names if n[0] == "s" and n[1:].isdigit()]

    def layer(self, name):
        if name not in self.maps:
            a = np.load(self.folder / f"{name}.npy", mmap_mode="r")
            if self.small:
                a = cv2.resize(np.asarray(a, np.float32), self.size[::-1], interpolation=cv2.INTER_AREA)
            self.maps[name] = a
        return self.maps[name]

    def light(self, weights, region=None):
        """weights: name -> strength or colour. region: name -> mask that scales the layer (a mirror that answers late)."""
        out = np.zeros((*self.size, 3), np.float32)
        for name, w in weights.items():
            w = np.asarray(w, np.float32)
            if not np.any(w > 1e-4) or name not in self.names:
                continue
            part = np.asarray(self.layer(name), np.float32)
            if region and name in region:
                part = part * region[name]
            if w.ndim:
                out += part * w
            else:
                cv2.scaleAdd(part, float(w), out, out)
        return out

    def bar(self, at, width, power=1.0, soft=0.9):
        """A bar of light, `width` strips wide, centred on strip `at`."""
        out = {}
        for i, n in enumerate(self.strips):
            w = min(1.0, max(0.0, 0.5 - (abs(i - at) - width / 2) / soft / 2))
            if w > 0:
                out[n] = power * w * w * (3 - 2 * w)
        return out


def join(*many):
    out = {}
    for one in many:
        for k, v in one.items():
            out[k] = out.get(k, 0) + v
    return out


# ---------------------------------------------------------------------------------------------- the film
class Film:
    def __init__(self, width=3840):
        self.w, self.h, self.s = width, width * 9 // 16, width / 3840
        self.packs, self.spaces, self.photos, self.floors, self.zooms = {}, {}, {}, {}, {}

    def pack(self, name):
        if name not in self.packs:
            if len(self.packs) > 2:
                self.packs.pop(next(iter(self.packs)))      # one or two shots are in play at a time
            self.packs[name] = Pack(name, self.w)
        return self.packs[name]

    def space(self, name, depth, lens, shift=0.0):
        if name not in self.spaces:
            self.spaces[name] = Space(depth, lens / 36 * self.w, self.w / 2, self.h / 2 + shift * self.w, (self.w, self.h))
        return self.spaces[name]

    def drift(self, name, space, a, k, tx, tz):
        """The camera drifts through a still picture, just close enough never to see past its edge."""
        path = lambda k: dict(tx=mix(*tx, k), tz=mix(*tz, k))
        if name not in self.zooms:
            z, (h, w) = 1.0, space.d.shape
            for at in np.linspace(-0.14, 1.14, 9):          # a little longer than the shot: wipes overlap
                for _ in range(12):
                    qx, qy = space.look(zoom=z, **path(at))
                    over = max(-float(qx.min()), float(qx.max()) - w, (-float(qy.min())) * w / h, (float(qy.max()) - h) * w / h)
                    if over <= 0.4:
                        break
                    z *= 1 + 1.1 * over / (w / 2)
            self.zooms[name] = z
        return space.view(a, zoom=self.zooms[name], **path(k))

    def sequence(self, name, u):
        """A shot rendered frame by frame."""
        folder = WORK / "render" / name
        f = int(round(u * cut.FPS))
        path = folder / f"f{f:04d}.exr"
        if not path.exists():
            have = sorted(folder.glob("f*.exr"))
            path = min(have, key=lambda p: abs(int(p.stem[1:]) - f))
        return grade.enlarge(grade.read(path), self.w, self.h)

    # -------------------------------------------------------------------------------- scene 1 and the ending
    HALLS = {"s1": (-0.012, 1.7), "s1e": (-0.012, 1.7), "s1x": (0.035, 0.55)}      # the camera's shift and its height over the floor

    def floor(self, name):
        """The hall's space, with the mirror image as deep as what it shows, and the mask of the floor."""
        if name not in self.floors:
            p, (shift, eye) = self.pack(name), self.HALLS[name]
            d = p.depth
            h, w = d.shape
            m = tidy(np.load(WORK / "pack" / f"{name}m" / "depth.npy"))[::-1]
            m = cv2.resize(np.ascontiguousarray(m), (w, h), interpolation=cv2.INTER_LINEAR)
            horizon, f = h / 2 + shift * w, 30 / 36 * w
            rows = np.arange(h, dtype=np.float32)[:, None] + 0.5
            on = np.abs(d * np.maximum(rows - horizon, 0.5) / f - eye) < 0.06 * eye
            on &= rows > horizon + 8 * w / 3840
            self.space(name, np.where(on, np.maximum(m, d), d), 30, shift)
            self.floors[name] = cv2.GaussianBlur(on.astype(np.float32), (0, 0), 1.2)
        return cv2.resize(self.floors[name], self.pack(name).size[::-1], interpolation=cv2.INTER_LINEAR)[..., None]

    def hall(self, name, weights, forward, sky=1.0, deep=1.0, **look):
        """sky, deep: strength of the sign itself and of its mirror image."""
        p, f = self.pack(name), self.floor(name)
        rest = {k: v for k, v in weights.items() if k not in ("face", "halo")}
        a = p.light(rest)
        lit = {k: v for k, v in weights.items() if k in ("face", "halo") and v > 1e-4}
        if lit and max(sky, deep) > 1e-3:
            b = p.light(lit)
            a = a + (b if min(sky, deep) > 0.999 else b * (sky * (1 - f) + deep * f))
        a = self.spaces[name].view(a, tz=forward)
        return develop(a, **{**dict(stops=0.36, contrast=1.22, glow=0.13, size=0.030, threshold=0.0, vig=0.30, shadows=(-0.004, 0.001, 0.018)), **look})

    def s1(self, u, t):
        w = {}
        dim = mix(1.0, 0.13, ease(5.55, 6.6, t))
        for k, on in enumerate(cut.LAMPS_ON):
            w[f"s{8 - k:02d}"] = strike(t - on, 1.0 if k in (0, 2) else 0.2) * dim * (0.9 if k == 0 else 1.0)
        first = strike(t - cut.LAMPS_ON[0])
        w["wash"] = 0.22 * first * mix(1, 1.5, ease(5.6, 7.0, t))
        w["ambient"] = 0.5 * smooth(1.2, 5, t)
        on = strike(t - cut.SIGN_ON, 0.2) * smooth(-0.05, 0.75, t - cut.SIGN_ON)
        w["face"], w["halo"] = 0.62 * on, 0.55 * on
        a = self.hall("s1", w, mix(0.0, 2.75, ease(-3.0, 11.5, t)), deep=ease(cut.MIRROR_ON - 0.1, cut.MIRROR_ON + 1.0, t))
        end = cut.START["stone"]
        return a * (1 - smooth(end - 0.34, end - 0.02, t))

    def sign(self, u, t):
        w, up = {}, ease(0.0, 0.8, u)
        for i, off in enumerate(cut.LAMPS_OFF):
            left = 1.0 if t < off else max(0.0, 1 - (t - off) / 0.10) + 0.05 * math.exp(-(t - off) * 5)
            w[f"s{i:02d}"] = 0.42 * left * up
        dark = smooth(cut.LAMPS_OFF[0], cut.LAMPS_OFF[-1] + 0.5, t)
        w["wash"], w["ambient"] = 0.34 * up * (1 - 0.7 * dark), 0.5 * up * (1 - dark)
        on = smooth(0.15, 0.95, u)
        w["face"], w["halo"] = 0.62 * on, 0.55 * on
        sky = 1 - smooth(cut.SIGN_OFF - 0.02, cut.SIGN_OFF + 0.10, t)     # the letters go dark, the floor keeps them a moment longer
        deep = 1 - smooth(cut.SIGN_OFF + 0.28, cut.SIGN_OFF + 0.88, t)
        return self.hall("s1e", w, mix(0.0, 2.5, ease(-2.5, 10.0, u)), sky, deep)

    def years(self, u, t):
        """The finished floor, whole, low in the frame: one bar of light crosses it while the years count up."""
        k = u / cut.long("years")
        return self.layer("s3hero", 62, u, t, 5, 27, cut.long("years"), 0.95, front=0.42 * ease(0, 0.8, u) + 0.02, low=0.42 * ease(0, 0.8, u) + 0.02, rims=(0.55, 0.55),
                          tx=(-0.12, 0.12), tz=(0.0, 0.50), haze=mix(0.6, 1.0, k), stops=0.55)

    def metres(self, u, t):
        """An empty hall that runs on and on: the light travels away over the floor."""
        w = {f"s{i:02d}": 0.80 * smooth(0, 0.22, u - 0.05 - 0.085 * i) for i in range(20)}
        w["ambient"] = 0.8 * ease(0.0, 0.8, u)
        return self.hall("s1x", w, mix(0.0, 2.3, u / cut.long("metres")), stops=0.45, contrast=1.26)

    # -------------------------------------------------------------------------------- scene 2
    def stone(self, u, t):
        p, k = self.pack("s2a"), u / cut.long("stone")
        a = p.light(join(p.bar(mix(13.5, 25.5, k ** 0.9), 2.2, 1.35, 1.8), {"rim": 0.8}))
        a = self.drift("s2a", self.space("s2a", p.depth, 60), a, k, (-0.08, 0.06), (0.0, 0.42))
        return develop(a, stops=0.85, contrast=1.32, glow=0.05, vig=0.55)

    def polished(self, u, t):
        """The rendered frames begin a little before the cut, so the shot already moves inside the wipe."""
        a = self.sequence("s2d", u + 0.30)
        return develop(a, stops=0.15, contrast=1.30, glow=0.10, size=0.022, threshold=0.7, vig=0.5)

    def steel(self, u, t):
        p, k = self.pack("s2b"), u / cut.long("steel")
        a = p.light(join(p.bar(mix(1.0, 12.4, k), 1.5, mix(1.0, 0.8, ease(0.6, 1.0, k)), 1.5), {"rim": mix(0.34, 0.20, k)}))
        a = self.drift("s2b", self.space("s2b", p.depth, 100), a, k, (-0.040, 0.032), (0.0, 0.20))
        return develop(a, stops=0.1, contrast=1.28, glow=0.10, size=0.02, threshold=0.7, vig=0.45)

    def resin(self, u, t):
        a = self.sequence("s2c", u)
        return develop(a, stops=0.45, contrast=1.24, glow=0.10, size=0.022, threshold=0.7, vig=0.4)

    # -------------------------------------------------------------------------------- scene 3
    def layer(self, name, lens, u, t, first, last, long, power=1.0, rims=(0.5, 0.5), front=0.45, low=0.45, haze=1.0, tx=(-0.04, 0.04), tz=(0.0, 0.22), **look):
        p, k = self.pack(name), u / long
        a = p.light(join(p.bar(mix(first, last, k), 1.7, power, 1.3), {"rim": rims[0], "rimleft": rims[1], "front": front, "low": low, "haze": haze}))
        a = self.drift(name, self.space(name, p.depth, lens), a, k, tx, tz)
        return develop(a, **{**dict(stops=0.55, contrast=1.22, glow=0.09, size=0.022, threshold=0.7, vig=0.4), **look})

    def block(self, u, t):
        return self.layer("s3surface", 66, u, t, 7, 24, cut.long("block"), 0.85, front=0.25, low=0.25, tz=(0.0, 0.18))

    def open(self, u, t):
        return develop(self.sequence("s3open", u), stops=0.6, contrast=1.22, glow=0.09, size=0.022, threshold=0.7, vig=0.4)

    def concrete(self, u, t):
        return self.layer("s3concrete", 75, u, t, 6, 21, cut.long("concrete"), 1.1, front=0.55, low=0.6, stops=0.75)

    def primer(self, u, t):
        return self.layer("s3primer", 66, u, t, 10, 24, cut.long("primer"), 0.8, front=0.3, low=0.35)

    def seal(self, u, t):
        return self.layer("s3resin", 66, u, t, 9, 25, cut.long("seal"), 0.8, front=0.35, low=0.35)

    def close(self, u, t):
        return develop(self.sequence("s3close", u), stops=0.6, contrast=1.22, glow=0.09, size=0.022, threshold=0.7, vig=0.4)

    # -------------------------------------------------------------------------------- scene 4
    def aisle(self, u, t):
        return develop(self.sequence("s4a", u), stops=1.15, contrast=1.20, glow=0.12, size=0.026, threshold=0.5, vig=0.3)

    def drops(self, u, t):
        p, k = self.pack("drops"), u / cut.long("drops")
        a = p.light(join(p.bar(mix(9, 24, k), 1.8, 0.62, 1.2), {"rim": 0.5, "back": 0.9}))
        a = self.drift("drops", self.space("drops", p.depth, 90), a, k, (-0.035, 0.035), (0.0, 0.16))
        return develop(a, stops=0.35, contrast=1.22, glow=0.09, size=0.022, threshold=0.7, vig=0.4)

    # -------------------------------------------------------------------------------- official photographs
    ORIGINALS = {"hangar": "op__op-3.webp", "test": "perf__perf-1.png", "epoxy": "epoxy-application-hero.png", "blueprint": "monodizayn-blueprint-hero.png"}

    def photo(self, name):
        if name not in self.photos:
            if len(self.photos) > 1:
                self.photos.pop(next(iter(self.photos)))
            path = HERE / "photo" / f"{name}.jpg"
            if not path.exists():
                path = WORK / "photo" / f"{name}.png"
            if not path.exists():                           # still being enlarged: the original does for a draft
                path = next((WORK / "site/img").glob(f"*{self.ORIGINALS[name]}"))
            a = cv2.imread(str(path))[..., ::-1]
            if a.shape[1] > self.w * 1.35:
                a = cv2.resize(a, (int(self.w * 1.3), round(self.w * 1.3 * a.shape[0] / a.shape[1])), interpolation=cv2.INTER_AREA)
            self.photos[name] = (a.astype(np.float32) / 255) ** 2.2
        return self.photos[name]

    CLIPS = {"xcoat": 0, "hangar": 34, "epoxy": 62}             # first frame used of each camera move

    def clip(self, name, u):
        """One frame of a camera move that was generated from the official photograph, as light. None if there is no such move."""
        folder = WORK / "clips" / name
        if not folder.exists():
            return None
        a = cv2.imread(str(folder / f"{min(95, max(0, self.CLIPS[name] + round(u * cut.FPS))):04d}.png"))[..., ::-1]
        if a.shape[1] != self.w:
            a = cv2.resize(a, (self.w, self.h), interpolation=cv2.INTER_AREA if a.shape[1] > self.w else cv2.INTER_CUBIC)
        return (a.astype(np.float32) / 255) ** 2.2

    def through(self, name, u, light=None, keep=0.55, tint=(0.90, 0.96, 1.10), geometry=None, k=0.0, tx=(0, 0), tz=(0, 0), dense=0.0, **look):
        """A photograph with depth. light(depth, x, y): strength of the light at every pixel. keep: share of its colour that stays. dense: strong colours turn darker, as on film."""
        a = self.clip(name, u)
        moving = a is not None
        a = a if moving else self.photo(name)
        if name not in self.spaces:
            g = geometry(5016, 2823)
            k = self.w / 5016
            d = room((self.w // 4, self.h // 4), g["f"] * k / 4, g["vx"] * k / 4, g["vy"] * k / 4, [(x * k / 4, y * k / 4) for x, y in g["ground"]],
                     [(x * k / 4, y * k / 4) for x, y in g["ceiling"]] if g.get("ceiling") else None, g.get("tall", 2.5), g.get("mirror", 1.0))
            s = Space(d, g["f"] * k, g["vx"] * k, g["vy"] * k, (self.w, self.h))
            self.spaces[name] = s
        s = self.spaces[name]
        grey = cv2.transform(a, np.array([[0.2126, 0.7152, 0.0722]], np.float32))
        if dense:
            top, low = a.max(-1), a.min(-1)
            strong = 1 - dense * np.clip((top - low) / np.maximum(top, 0.02), 0, 1)
        a = grey[..., None] * np.array(tint, np.float32) * (1 - keep) + a * keep
        if dense:
            a = a * strong[..., None]
        if light is not None:
            y, x = np.mgrid[0:s.d.shape[0], 0:s.d.shape[1]].astype(np.float32)
            m = light(s.d, x / s.d.shape[1], y / s.d.shape[0]).astype(np.float32)
            a = a * cv2.resize(m, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_LINEAR)[..., None]
        if not moving:
            a = self.drift(name, s, a, k, tx, tz)
        return develop(a, **{**dict(stops=1.55, contrast=1.42, saturation=1.05, glow=0.10, size=0.022, threshold=0.55, vig=0.45), **look})

    def xcoat(self, u, t):
        k = u / cut.long("xcoat")
        geometry = lambda w, h: dict(f=3000, vx=2860, vy=1000, mirror=3.3, tall=2.6,
                                     ground=[(0, 1235), (1950, 1140), (2600, 1130), (3060, 1140), (3500, 1165), (4060, 1235), (4440, 1275), (5016, 1330)],
                                     ceiling=[(0, -900), (1300, 0), (1950, 430), (2400, 480), (3300, 480), (3560, 200), (3700, -300), (5016, -900)])
        wave = mix(26, 0.5, ease(-0.25, 1.35, u))
        light = lambda d, x, y: 0.10 + 0.98 / (1 + np.exp((wave - d) / 1.6))
        return self.through("xcoat", u, light, 0.75, geometry=geometry, k=k, tz=(0.0, 1.15), tx=(-0.12, 0.14), stops=1.25)

    def hangar(self, u, t):
        k = u / cut.long("hangar")
        geometry = lambda w, h: dict(f=3300, vx=2500, vy=860, ground=[(0, 1010), (900, 1000), (1700, 985), (2600, 985), (3400, 1015), (4200, 1050), (5016, 1075)])
        light = lambda d, x, y: 0.72 + 0.42 * np.exp(-((x - mix(0.1, 0.95, k)) / 0.28) ** 2)
        return self.through("hangar", u, light, 0.6, geometry=geometry, k=k, tz=(0.0, 0.50), tx=(-0.16, 0.12), stops=1.65)

    def apply(self, u, t):
        k = u / cut.long("apply")
        geometry = lambda w, h: dict(f=3300, vx=2450, vy=930, ground=[(0, 1165), (1800, 1115), (2900, 1115), (2950, 1430), (3560, 1430), (3620, 1130), (5016, 1240)])
        return self.through("epoxy", u, None, 0.6, geometry=geometry, dense=0.65, k=k, tz=(0.0, 0.26), tx=(-0.05, 0.07), stops=1.35)

    def test(self, u, t):
        k = u / cut.long("test")
        geometry = lambda w, h: dict(f=3300, vx=2508, vy=960, ground=[(0, 1240), (1500, 1240), (1560, 2070), (3250, 2070), (3450, 2060), (4640, 2060), (4800, 1240), (5016, 1240)])
        return self.through("test", u, None, 0.7, geometry=geometry, k=k, tz=(0.0, 0.16), tx=(0.05, -0.06), stops=1.35)

    def draw(self, u, t):
        """MonoDizayn's own drawing, turned to light lines on night blue, drawn from left to right."""
        a = self.photo("blueprint")
        k = u / cut.long("draw")
        ink = 1 - cv2.transform(a, np.array([[0.2126, 0.7152, 0.0722]], np.float32)) ** (1 / 2.2)
        red = np.clip(a[..., 0] - a[..., 1], 0, 1) ** 0.6
        ink = np.clip((ink - 0.06) * 1.5, 0, 1)
        h, w = ink.shape
        x = np.linspace(0, 1, w, dtype=np.float32)[None]
        y = np.linspace(0, 1, h, dtype=np.float32)[:, None]
        front = mix(-0.15, 1.5, ease(-0.35, 1.0, u))
        shown = np.clip((front - (x * 0.75 + y * 0.35)) / 0.16, 0, 1)
        edge = np.exp(-((front - 0.08 - (x * 0.75 + y * 0.35)) / 0.05) ** 2)
        lines = (ink ** 1.1 * (0.40 + 1.5 * edge)) * shown
        b = lines[..., None] * np.array([0.62, 0.80, 1.12], np.float32) + (red * shown)[..., None] * np.array([0.30, 0.36, 0.5], np.float32) * 0.6
        b += np.array([0.0012, 0.0028, 0.0075], np.float32)
        z = mix(1.10, 1.17, k)
        m = np.float32([[self.w / w * z, 0, -self.w * (z - 1) * 0.62], [0, self.w / w * z, -self.h * (z - 1) * 0.60]])
        b = cv2.warpAffine(b, m, (self.w, self.h), flags=cv2.INTER_AREA if self.w < w * 0.6 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        return develop(np.maximum(b, 0), stops=0.4, contrast=1.10, glow=0.12, size=0.016, threshold=0.25, vig=0.45)

    # -------------------------------------------------------------------------------- one frame
    WIPES = {"polished": 0.55, "steel": 0.40, "drops": 0.45, "apply": 0.30, "test": 0.30}
    FADES = {"stone": 0.45, "block": 0.30, "aisle": 0.0, "xcoat": 0.35, "hangar": 0.35, "draw": 0.30, "years": 0.35, "metres": 0.30, "sign": 0.0}

    def shot(self, name, t):
        a, b = cut.span(name)
        return getattr(self, name)(t - a, t)

    def picture(self, t):
        name, u = cut.at(t)
        i = cut.NAMES.index(name)
        # A wipe is a bar of light that crosses the frame and leaves the next shot behind it. It is centred on the cut.
        for j in (i, i + 1):
            if 0 < j < len(cut.NAMES) and cut.NAMES[j] in self.WIPES:
                long, start = self.WIPES[cut.NAMES[j]], cut.START[cut.NAMES[j]]
                if abs(t - start) < long / 2:
                    k = (t - start) / long + 0.5
                    old, new = self.shot(cut.NAMES[j - 1], min(t, start + long)), self.shot(cut.NAMES[j], max(t, start - long))
                    x = np.linspace(0, 1, self.w, dtype=np.float32)[None] + np.linspace(0.10, -0.10, self.h, dtype=np.float32)[:, None]
                    d = (mix(-0.35, 1.35, k) - x)
                    m = np.clip(d / 0.16 + 0.5, 0, 1)
                    m = (m * m * (3 - 2 * m))[..., None]
                    shine = (np.exp(-(d / 0.075) ** 2) * 0.42 + np.exp(-(d / 0.22) ** 2) * 0.10)[..., None] * math.sin(math.pi * k)
                    c = old * (1 - m) + new * m
                    return c + (1 - c) * shine * np.array([0.90, 0.95, 1.0], np.float32)
        a = self.shot(name, t)
        long = self.FADES.get(name, 0)
        if long and u < long:
            k = smooth(-0.02, long, u)
            a = a ** (1 + (1 - k) * 1.2) * k                # comes out of the dark, highlights first
        return a

    # -------------------------------------------------------------------------------- words
    def text(self, a, t, words, start, stop, x, y, size, name="Medium", **how):
        s = self.s
        return ty.line(a, t, words, start, stop, x * s, y * s, size * s, name, **how)

    def rule(self, a, x, y, length, grow, alpha, thick=3, vertical=False):
        """A hairline that draws itself."""
        s = self.s
        n = length * grow * s
        if n < 1 or alpha <= 0:
            return a
        cover = np.ones((max(1, round(thick * s)), int(n)), np.float32)
        if vertical:
            cover = cover.T
        return ty.put(a, cover, x * s, y * s, SOFT, alpha)

    def shade(self, a, x, y, wide, high, least, most):
        """How dark the ground under words has to be: the brighter the picture there, the darker. x, y, high in master pixels."""
        part = a[int(y * self.s):int((y + high) * self.s), max(0, int(x * self.s)):int(x * self.s + wide)]
        return mix(least, most, smooth(0.18, 0.55, float(np.percentile(part.mean(-1), 92))))

    def label(self, a, t, head, sub, start, stop, x=240, y=1700):
        """Name of a material or a product, with one fact beneath it."""
        pace = dict(into=0.42, out=0.20) if stop - start < 1.3 else dict(into=0.9, out=0.45)      # short shots get quick words
        k, out = ty.ease((t - start) / pace["into"]), 1 - smooth(stop - pace["out"], stop, t)
        if start <= t <= stop:
            a = self.rule(a, x + 4, y - 158, 132, k, 0.8 * out)
            wide = max(ty.width(head, "Medium", 124 * self.s, -0.02), ty.width(sub or "", "Regular", 50 * self.s, 0.004))
            dark = self.shade(a, x, y - 95, wide, 195 if sub else 110, 0.35, 0.72)
            a = self.text(a, t, head, start, stop, x, y, 124, "Medium", spacing=-0.02, colour=WHITE, shade=dark, **pace)
            if sub:
                a = self.text(a, t, sub, start + 0.14, stop, x + 4, y + 84, 50, "Regular", spacing=0.004, colour=mix(np.array(SOFT), np.array(WHITE), (dark - 0.35) / 0.37), shade=dark, **pace)
        return a

    # What stands on screen, in the words of the official site
    WORDS = {
        "en": dict(concrete=("Concrete", "Structure and crack control"), primer=("Primer", "Adhesion and sealing"), seal=("Epoxy resin", "Wear and impact resistance"),
                   xcoat="Up to 3× the wear resistance of classic multilayer epoxy", draw="Design", apply="Application", test="Test & control",
                   years="years of experience", metres="square metres delivered", point=","),
        "tr": dict(concrete=("Beton", "Taşıma ve çatlak kontrolü"), primer=("Astar", "Aderans ve yüzey kapatma"), seal=("Epoksi reçine", "Aşınma ve darbe dayanımı"),
                   xcoat="Klasik çok katlı epoksiye göre 3 kata varan aşınma direnci", draw="Tasarım", apply="Uygulama", test="Test ve kontrol",
                   years="yıl deneyim", metres="metrekare endüstriyel zemin uygulaması", point="."),
    }

    def titles(self, a, t, lang="en"):
        S, W, V = cut.START, self.WORDS[lang], cut.VOICES[lang]
        for i, stop in ((3, S["polished"] - 0.15), (4, S["resin"] - 0.05), (5, S["block"] - 0.10)):                 # stone, steel, resin
            a = self.text(a, t, V[i][2][:-1], V[i][0] - 0.12, stop, 240, 1780, 190, "Light", spacing=-0.03, colour=WHITE, shade=0.3)
        for shot, nxt in (("concrete", "primer"), ("primer", "seal"), ("seal", "close")):
            a = self.label(a, t, *W[shot], S[shot] + 0.18, S[nxt] - 0.02)
        a = self.label(a, t, "MONOFLOOR X-COAT", W["xcoat"], S["xcoat"] + 0.45, S["hangar"] - 0.08)
        for shot, nxt in (("draw", "apply"), ("apply", "test"), ("test", "years")):
            a = self.label(a, t, W[shot], None, S[shot] + 0.04, S[nxt] - 0.02)
        # numbers count up and settle
        for shot, nxt, goal, sub in (("years", "metres", 29, W["years"]), ("metres", "sign", 30_000_000, W["metres"])):
            start, stop = S[shot] + 0.25, S[nxt] - 0.05
            if start <= t <= stop:
                k = ty.ease((t - start) / 1.25)
                n = goal if k > 0.9995 else int(goal * k)
                if goal > 1000:
                    n = n if n == goal else n // 1000 * 1000 + (n // 7) % 1000
                show = lambda v: f"{v:,}".replace(",", W["point"])
                words = show(n) + ("+" if n == goal else "")
                size = 560 if goal < 1000 else 400
                full = ty.width(show(goal) + "+", "Light", size * self.s, -0.045) / self.s
                x0 = 1920 - full / 2
                shown = ty.width(show(n) + "+", "Light", size * self.s, -0.045) / self.s          # the "+" keeps its place while the number runs
                a = self.text(a, t, words, start, stop, x0 + full - shown, 800 if goal < 1000 else 1290, size, "Light", spacing=-0.045, colour=WHITE, shade=0.25)
                a = self.text(a, t, sub, start + 0.3, stop, 1920, 935 if goal < 1000 else 1420, 74, "Regular", spacing=0.002, anchor="centre", colour=SOFT, shade=0.3)
        begins, _, last = V[-1]
        # the closing line stands in the dark between the sign and its mirror image
        a = self.text(a, t, last, begins - 0.05, cut.SIGN_OFF - 0.05, 1920, 1206, 112, "Light", spacing=-0.018, anchor="centre", colour=WHITE, into=1.3, out=0.4)
        a = self.text(a, t, "monoblok.com.tr", begins + 1.35, cut.SIGN_OFF - 0.05, 1920, 1318, 52, "Regular", spacing=0.02, anchor="centre", colour=SOFT, into=1.1, out=0.4)
        return a

    TITLED = (3, 4, 5, 17, 18)                              # lines that are already on screen as titles

    def subtitles(self, a, t, lang="en"):
        for i, (start, long, words) in enumerate(cut.VOICES[lang]):
            if i in self.TITLED:
                continue
            stop = cut.leaves(i, cut.VOICES[lang])
            if start - 0.06 <= t <= stop:
                wide = ty.width(words, "Regular", 78 * self.s)
                shade = self.shade(a, 1920 - wide / 2 / self.s, 1935, wide, 100, 0.55, 0.92)
                a = self.text(a, t, words, start - 0.06, stop, 1920, 2010, 78, "Regular", spacing=0.0, anchor="centre", colour=(0.93, 0.935, 0.945), into=0.28, out=0.22, rise=0.0, soft=0.05, shade=shade)
        return a

    def versions(self, t, langs=("en",)):
        """The finished frame without and with subtitles, for every language in turn. The picture itself is made once."""
        base, n, out = np.ascontiguousarray(self.picture(t), np.float32), int(round(t * cut.FPS)), []
        for lang in langs:
            a = self.titles(base.copy(), t, lang)
            spoken = any(s - 0.1 <= t <= s + d + 0.5 and i not in self.TITLED for i, (s, d, _) in enumerate(cut.VOICES[lang]))
            b = self.subtitles(a.copy(), t, lang) if spoken else None
            clean = grade.grain(np.clip(a, 0, 1), n, 0.0125, 1.35)
            out += [clean, clean if b is None else grade.grain(np.clip(b, 0, 1), n, 0.0125, 1.35)]
        return out

    def frame(self, t):
        return self.versions(t, (os.environ.get("FILM_LANG", "en"),))[1 if SUBTITLES else 0]


if __name__ == "__main__":
    if sys.argv[1] == "still":
        width, out, times = int(sys.argv[2]), sys.argv[3], [float(x) for x in sys.argv[4:]]
        film = Film(width)
        shots = []
        for t in times:
            a = film.frame(t)
            a = (a * 255 + 0.5).astype(np.uint8).copy()
            if len(times) > 1:
                cv2.putText(a, f"{t:.2f}", (8, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (120, 130, 150), 1, cv2.LINE_AA)
            shots.append(a)
        cols = int(os.environ.get("COLS", "2")) if len(shots) > 1 else 1
        while len(shots) % cols:
            shots.append(np.zeros_like(shots[0]))
        sheet = np.concatenate([np.concatenate(shots[i:i + cols], 1) for i in range(0, len(shots), cols)], 0)
        cv2.imwrite(out, sheet[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 92])
    elif sys.argv[1] == "part":
        # comp.py part WIDTH first last clean.mov subtitled.mov [clean-tr.mov subtitled-tr.mov] : frames first…last-1 as ProRes, for export.py
        width, first, last = (int(x) for x in sys.argv[2:5])
        film = Film(width)

        def writer(path):
            return subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb48le", "-s", f"{film.w}x{film.h}", "-r", str(cut.FPS), "-i", "-",
                                     "-vf", "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int+full_chroma_inp", "-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le",
                                     "-vendor", "apl0", "-qscale:v", "5", "-threads", "2", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", path], stdin=subprocess.PIPE)

        out = [writer(p) for p in sys.argv[5:]]
        langs = ("en", "tr")[:len(out) // 2]
        began = time.time()
        for f in range(first, last):
            for w, a in zip(out, film.versions(f / cut.FPS, langs)):
                w.stdin.write((a * 65535 + 0.5).astype("<u2").tobytes())
        for w in out:
            w.stdin.close()
            assert w.wait() == 0, "ffmpeg"
        print(f"{first}-{last} {(time.time() - began) / (last - first):.2f} s a frame", flush=True)
