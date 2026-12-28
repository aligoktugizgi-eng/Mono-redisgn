"""One stretch of the aisle: four bays of racking with everything on them, and the roof above."""
import math

import numpy as np

from kit import CELLS, Mesh, PAPER, TAU, cell

BAY, LEVEL, LEVELS, BAYS = 2.8, 1.75, 7, 4
FRONT, DEPTH = 1.35, 1.1      # middle of the front posts, and from there to the rear ones
LONG = BAY * BAYS
BEAM = 0.115                  # height of a beam. Pallets stand on top of it.
LAMP = 13.6


class Patches:
    """Flat pieces for the web, each with its place in the picture sheet to come: points in a grid, and how fine it has to be."""

    def __init__(self):
        self.all = []

    def grid(self, points, across, up, fine, squeeze=1.0, kind=""):
        """`points`: rows from bottom to top. `across` and `up` in metres, `fine` in shares of the finest."""
        middle = np.asarray(points, float).reshape(-1, 3).mean(0)
        if middle[2] < 2 * LEVEL and across < BAY * 1.5: fine = fine * CLOSER[min(max(int(middle[1] / BAY), 0), BAYS - 1)]
        self.all.append({"points": np.asarray(points, float), "size": (across, up), "fine": (fine * squeeze, fine), "kind": kind})

    def quad(self, corner, along, up, fine, squeeze=1.0, kind=""):
        corner, along, up = (np.asarray(k, float) for k in (corner, along, up))
        self.grid([[corner, corner + along], [corner + up, corner + along + up]], np.linalg.norm(along), np.linalg.norm(up), fine, squeeze, kind)


# How much detail each level of the racking needs: the higher, the further from the eye.
FINE = (1.0, 0.95, 0.5, 0.3, 0.24, 0.2, 0.18)
# Where the camera rests, these bays stand next to it.
CLOSER = (0.9, 1.05, 1.1, 1.3)


class Aisle:
    def __init__(self, seed=5):
        self.m = Mesh(seed); self.f = Mesh(seed + 1); self.p = Patches(); self.r = np.random.default_rng(seed)

    # The stock ------------------------------------------------------------------------------------------------------

    def faces(self, x0, x1, y0, y1, z0, z1, level, side=0.55, top=False, kind="load"):
        """The sides of a block that can be seen from the aisle: front, the one towards the camera, and the top of low ones."""
        fine = FINE[level]
        self.p.quad((x0, y1, z0), (0, y0 - y1, 0), (0, 0, z1 - z0), fine, 0.66, kind)
        deep = min(side, x1 - x0)
        self.p.quad((x0, y0, z0), (deep, 0, 0), (0, 0, z1 - z0), fine * 0.62, 1.0, kind + "-side")
        if x1 - x0 > deep:
            self.p.quad((x0 + deep, y0, z0), (x1 - x0 - deep, 0, 0), (0, 0, z1 - z0), fine * 0.2, 1.0, kind + "-side")
        if top:
            self.p.quad((x0, y1, z1), (0, y0 - y1, 0), (x1 - x0, 0, 0), fine * 0.42, 1.0, kind + "-top")

    def pallet(self, x, y, z, level, patches=True):
        m = self.m
        for w, at in zip((0.145, 0.1, 0.145, 0.1, 0.145), (-0.3275, -0.16375, 0, 0.16375, 0.3275)):
            m.box((x, y + at + self.r.normal(0, 0.0015), z + 0.133), (1.2 + self.r.normal(0, 0.003), w, 0.022), "wood", 0.0015, grain=0)
        for dx in (-0.5275, 0, 0.5275):
            m.box((x + dx, y, z + 0.111), (0.145, 0.8, 0.022), "wood", 0.0015, grain=1)
            for w, dy in ((0.1, -0.35), (0.145, 0), (0.1, 0.35)):
                m.box((x + dx, y + dy, z + 0.061), (0.145 if dx == 0 else 0.1, w, 0.078), "block" if self.r.random() < 0.55 else "wood", 0.002, grain=1)
        for w, dy in ((0.1, -0.35), (0.145, 0), (0.1, 0.35)):
            m.box((x, y + dy, z + 0.011), (1.2, w, 0.022), "wood", 0.0015, grain=0)
        if patches:
            self.faces(x - 0.6, x + 0.6, y - 0.4, y + 0.4, z, z + 0.144, level, 0.4, kind="pallet")
            if level: self.under(x, y, z, level)
        return z + 0.144

    def under(self, x, y, z, level):
        self.p.quad((x - 0.6, y - 0.4, z), (0, 0.8, 0), (1.2, 0, 0), 0.2 if level < 3 else 0.1, 1.0, "under")

    def label(self, x, y, z, w, h, which, turn=0.0, on=None):
        """
        A print on a face that looks at the aisle. Seen from there, left is where y is greater. Stamped straight onto a
        carton (`on`: its skin, the shift of its texture, its middle and its random numbers), or on a paper of its own.
        """
        l, b, r, t = cell(which); c, s = math.cos(turn), math.sin(turn); x0, y0, x1, y1 = (0, 0, 512, 512) if on else PAPER[which]
        inside = [(x0 / 512, 1 - y1 / 512), (x1 / 512, 1 - y1 / 512), (x1 / 512, 1 - y0 / 512), (x0 / 512, 1 - y0 / 512)]
        corners = [((px - 0.5) * w, (pz - 0.5) * h) for px, pz in inside]; mark = [(l + (r - l) * px, b + (t - b) * pz) for px, pz in inside]
        points = [(x, y - (px * c - pz * s), z + px * s + pz * c) for px, pz in corners]
        if not on: return self.m.patch(points, mark, "paper", mark=mark)
        skin, shift, (my, mz), rnd = on
        self.m.patch(points, [(p[1] - my + shift[0], p[2] - mz + shift[1]) for p in points], skin, rnd, mark)

    def carton(self, x, y, z, d, w, h, skin, tape, marks):
        """One carton by its front lower middle. `tape` 1: ends of the strip over the top, 2: flaps towards the aisle."""
        r = self.r; m = self.m; rnd = r.random(4)
        turn = r.normal(0, 0.006); y += r.normal(0, 0.0025); x += abs(r.normal(0, 0.004))
        shift = m.box((x + d / 2, y, z + h / 2), (d - 0.003, w - 0.004, h - 0.002), skin, 0.0035, turn, rnd=rnd)
        face = x + 0.0008 - abs(turn) * w * 0.4
        if tape == 1:
            long = r.uniform(0.045, 0.075)
            m.box((face, y + r.normal(0, 0.003), z + h - long / 2), (0.0012, 0.048, long), "tape", 0.0003)
            m.box((face, y + r.normal(0, 0.003), z + long / 2), (0.0012, 0.048, long), "tape", 0.0003)
        elif tape == 2:
            m.box((face, y + r.normal(0, 0.002), z + h / 2), (0.0012, 0.048, h * 0.985), "tape", 0.0003)
        for i, (which, dy, dz, size) in enumerate(marks):
            if r.random() < 0.94:
                self.label(face - 0.0009 - i * 0.0004, y + dy * w + r.normal(0, 0.002), z + dz * h + r.normal(0, 0.002), size, size, which, r.normal(0, 0.012), (skin, shift, (y, z + h / 2), rnd))

    def cartons(self, x, y, z, level, high, film=False, skin=None):
        r = self.r
        skin = skin or r.choice(["kraft", "kraft", "kraft2", "kraft2", "white"])
        across = r.choice([2, 2, 3, 3, 4]); deep = r.choice([2, 3, 4]); h = r.uniform(0.2, 0.42 if across < 4 else 0.28)
        w, d = 0.785 / across, 1.17 / deep
        rows = max(2, int(high / h)); tape = r.choice([0, 1, 1, 2]); marks = []
        if r.random() < 0.75: marks.append((int(r.integers(0, 6)), r.choice([-0.24, 0.24]), r.uniform(-0.05, 0.14) + 0.5, min(w, h) * r.uniform(0.4, 0.62)))
        if r.random() < 0.6: marks.append((int(r.integers(6, 10)), -np.sign(marks[0][1]) * 0.3 if marks else 0.3, r.uniform(0.6, 0.72), min(w, h) * r.uniform(0.22, 0.34)))
        if r.random() < 0.4: marks.append((int(r.integers(10, 13)), 0, r.uniform(0.22, 0.34), min(w * 0.8, h * 0.9)))
        front = x - 0.6 + r.uniform(0.004, 0.02); left = y - 0.785 / 2; missing = r.random() < 0.3 and rows > 2
        gone = int(r.integers(1, across)) if missing else 0
        for row in range(rows):
            top = row == rows - 1
            for k in range(across):
                if top and k >= across - gone: continue
                self.carton(front, left + (k + 0.5) * w, z + row * h, d, w, h, skin, tape, marks)
            for k in range(1, deep):
                if top and gone and across - gone <= 0: continue
                self.carton(front + k * d, left + w / 2, z + row * h, d, w, h, skin, tape, [])
        inside = z + rows * h - (h if gone else 0)
        self.m.box((front + d + (1.17 - d) / 2, left + w + (0.785 - w) / 2, (z + inside) / 2), (1.17 - d - 0.004, 0.785 - w - 0.004, inside - z - 0.004), skin, 0.003)
        low = z + (rows - 1) * h; full = z + rows * h; seen = full < 1.6
        if gone:
            kept = left + (across - gone) * w
            self.faces(front, front + 1.17, left, y + 0.785 / 2, z, low, level, top=low < 1.6)
            self.faces(front, front + 1.17, left, kept, low, full, level, top=seen)
        else:
            self.faces(front, front + 1.17, left, y + 0.785 / 2, z, full, level, top=seen)
        if film: self.film(front - 0.004, y, z - 0.03, 1.178, 0.795, (low if gone else full) - z + 0.036)
        return full

    def film(self, front, y, z, deep, wide, high, name="film", round_=0.012, slack=0.0):
        """A skin of stretch film around a load, open below, with softly rounded corners."""
        r = min(round_, wide / 3); outline = []
        for cx, cy, start in ((front + r, y - wide / 2 + r, math.pi), (front + deep - r, y - wide / 2 + r, 1.5 * math.pi), (front + deep - r, y + wide / 2 - r, 0), (front + r, y + wide / 2 - r, 0.5 * math.pi)):
            for k in range(5):
                a = start + k / 4 * math.pi / 2; outline.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        outline = np.array(outline); n = len(outline); closed = np.concatenate([outline, outline[:1]])
        run = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(closed, axis=0).T))]); middle = outline.mean(0)
        levels = [0.0, high - r * 1.2, high - r * 0.35, high]; pulls = [0.0, 0.0, r * 0.35, r * 1.2]
        v = []
        for h, pull in zip(levels, pulls):
            way = outline - middle; way /= np.abs(way).max(0) ; v += [(p[0] - w[0] * pull, p[1] - w[1] * pull, z + h) for p, w in zip(outline, way)]
        faces, uv = [], []
        for i in range(len(levels) - 1):
            for k in range(n):
                k2 = (k + 1) % n
                faces.append([i * n + k, i * n + k2, (i + 1) * n + k2, (i + 1) * n + k])
                uv += [(run[k], levels[i]), (run[k + 1], levels[i]), (run[k + 1], levels[i + 1]), (run[k], levels[i + 1])]
        last = (len(levels) - 1) * n
        faces.append([last + k for k in range(n)]); uv += [(p[0], p[1] + 3) for p in np.array(v)[last:]]
        (self.f if name == "film" else self.m).add(v, faces, uv, name, smooth=True)

    def wrapped(self, x, y, z, level, high, name):
        """Wrapped until nothing shows through."""
        front = x - 0.59; high = high * self.r.uniform(0.85, 1)
        self.film(front, y, z - 0.03, 1.18, 0.79, high + 0.03, name, 0.03)
        if self.r.random() < 0.8: self.label(front - 0.002, y + self.r.uniform(-0.2, 0.2), z + high * self.r.uniform(0.55, 0.75), 0.2, 0.2, int(self.r.integers(0, 6)), self.r.normal(0, 0.03))
        self.faces(front, front + 1.177, y - 0.392, y + 0.392, z, z + high - 0.002, level, top=z + high < 1.6)

    def sacks(self, x, y, z, level, high, film):
        r = self.r; name = r.choice(["sack", "sack", "sackwhite"]); thick = r.uniform(0.112, 0.135); rows = int(high / thick); part = self.sack
        size = np.array([0.405 / 0.46, 0.60 / 0.70, thick / 0.165])
        for row in range(rows):
            for i in range(2):
                for k in range(2):
                    self.m.model(part, (x - 0.3 + i * 0.6 + r.normal(0, 0.008), y - 0.2 + k * 0.4 + r.normal(0, 0.006), z + row * thick), name, math.pi / 2 + (math.pi if r.random() < 0.5 else 0) + r.normal(0, 0.02), size)
        top = z + rows * thick + 0.01
        self.faces(x - 0.6, x + 0.6, y - 0.4, y + 0.4, z, top, level, top=top < 1.6)
        if film: self.film(x - 0.61, y, z - 0.03, 1.22, 0.815, top - z + 0.035, round_=0.04)

    def round(self, x, y, z, radius, high, level, first, last, kind, taper=1.0):
        """The part of an upright cylinder that shows, from one direction to another in turns."""
        a = np.linspace(first, last, 13) * TAU
        rows = [[(x + radius * s * math.cos(t), y + radius * s * math.sin(t), z + h) for t in a] for h, s in ((0, taper), (high, 1.0))]
        self.p.grid(rows, abs(last - first) * TAU * radius, high, FINE[level], 0.8, kind)

    def pails(self, x, y, z, level, high, film):
        r = self.r; tall = 0.385; rows = max(1, int(high / (tall + 0.004))); tint = r.random()
        profile = [(0.0, 0.004), (0.138, 0.0), (0.142, 0.004), (0.157, 0.325), (0.166, 0.327), (0.166, 0.335), (0.158, 0.337), (0.159, 0.35)]
        lid = [(0.159, 0.345), (0.169, 0.346), (0.170, 0.372), (0.166, 0.376), (0.158, 0.376), (0.154, 0.368), (0.0, 0.366)]
        for row in range(rows):
            low = z + row * (tall + 0.004)
            if row: self.m.box((x, y, low - 0.003), (1.19, 0.79, 0.004), "kraft2", 0.0005)
            for i in range(3):
                for k in range(2):
                    at = (x - 0.4 + i * 0.4 + r.normal(0, 0.004), y - 0.2 + k * 0.4 + r.normal(0, 0.004), low)
                    rnd = (tint, *r.random(3)); self.m.lathe(at, profile, "pail", 36, rnd); self.m.lathe(at, lid, "lid", 36, rnd)
                    if film or (i and k): continue
                    self.round(*at, 0.166, tall - 0.009, level, 0.28 if i == 0 else 0.55, 0.95 if k == 0 else 0.7, "pail", 0.87)
        if film:
            high = rows * (tall + 0.004); self.film(x - 0.6, y, z - 0.03, 1.2, 0.8, high + 0.03, round_=0.12)
            self.faces(x - 0.6, x + 0.6, y - 0.4, y + 0.4, z, z + high, level, top=z + high < 1.6)

    def drums(self, x, y, z, level):
        for i in (0, 1):
            self.m.model(self.drum, (x - 0.31 + i * 0.62, y + self.r.normal(0, 0.01), z), "drum", self.r.uniform(0, TAU), 0.93)
        self.round(x - 0.31, y, z, 0.297, 0.865, level, 0.25, 0.95, "drum"); self.round(x + 0.31, y, z, 0.297, 0.865, level, 0.5, 0.95, "drum")

    def rolls(self, x, y, z, level, high, film):
        r = self.r; radius = 0.131; look = (r.random(), r.random()); rows = int((high - 2 * radius) / (radius * 1.74)) + 1
        for row in range(rows):
            for k in range(3 - row % 2):
                at = (y - 0.262 + (k + 0.5 * (row % 2)) * 0.264, z + radius + row * radius * 1.74); front = x - 0.6 + abs(r.normal(0.01, 0.012))
                rnd = (r.random(), look[1], 0, 0); a = np.linspace(0, TAU, 33)[:-1]
                ring = [(front, at[0] - radius * math.cos(t), at[1] + radius * math.sin(t)) for t in a]; hole = [(front, at[0] - 0.042 * math.cos(t), at[1] + 0.042 * math.sin(t)) for t in a]
                tube = [(front - 0.004, at[0] - 0.036 * math.cos(t), at[1] + 0.036 * math.sin(t)) for t in a]; deep = [(front + 0.25, *p[1:]) for p in tube]; back = [(front + 1.15, *p[1:]) for p in ring]
                def flat(p): return (-(p[1] - at[0]), p[2] - at[1])
                n = 32
                self.m.add(ring + hole, [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], [flat(p) for i in range(n) for p in (ring[i], ring[(i + 1) % n], hole[(i + 1) % n], hole[i])], "roll", rnd)
                self.m.add(hole + tube, [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], np.zeros((n * 4, 2)), "roll", (0.5, 0.9, 0, 0))
                self.m.add(tube + deep, [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], np.zeros((n * 4, 2)), "dark", rnd)
                self.m.add(back + ring, [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], [(a_, b_) for i in range(n) for a_, b_ in ((i * 0.026, 1.15), (i * 0.026 + 0.026, 1.15), (i * 0.026 + 0.026, 0), (i * 0.026, 0))], "rollside", rnd, True)
        top = z + 2 * radius + (rows - 1) * radius * 1.74
        self.faces(x - 0.6, x + 0.55, y - 0.4, y + 0.4, z, top, level)
        if film: self.film(x - 0.607, y, z - 0.03, 1.2, 0.81, top - z + 0.035, round_=0.09)

    def bin(self, x, y, z, level, high):
        """One big carton, held by two straps."""
        high = min(high, self.r.uniform(0.8, 1.15)); front = x - 0.58
        self.m.box((front + 0.58, y, z + high / 2), (1.16, 0.775, high), self.r.choice(["kraft", "kraft2"]), 0.006)
        self.m.box((front + 0.58, y, z + high - 0.05), (1.176, 0.79, 0.1), "kraft2", 0.004)
        for dy in (-0.2, 0.2): self.m.box((front + 0.58, y + dy, z + high / 2 - 0.05), (1.18, 0.016, high + 0.104), "cable", 0.0004)
        self.label(front - 0.012, y + 0.02, z + high * 0.52, 0.26, 0.26, int(self.r.integers(0, 6))); self.label(front - 0.012, y - 0.26, z + high * 0.62, 0.12, 0.12, 3)
        self.faces(front - 0.008, front + 1.168, y - 0.395, y + 0.395, z, z + high, level, top=z + high < 1.6)

    def place(self, kind, bay, slot, level):
        """What stands on one of the places for a pallet."""
        r = self.r
        if kind == "none": return
        x = FRONT + DEPTH / 2 + r.normal(0, 0.008); y = bay * BAY + 0.5 + slot * 0.9 + r.normal(0, 0.012); z = level * LEVEL + (BEAM + 0.002 if level else 0.0)
        if kind == "pallets":
            for _ in range(int(r.integers(5, 9))): z = self.pallet(x + r.normal(0, 0.008), y + r.normal(0, 0.006), z, level) + 0.001
            return
        z = self.pallet(x, y, z, level); high = r.uniform(0.85, 1.36); first = len(self.p.all)
        wrap = kind.endswith("+")
        name = kind.rstrip("+")
        if name in ("cartons", "white"): self.cartons(x, y, z, level, high, wrap, "white" if name == "white" else None)
        elif name == "sacks": self.sacks(x, y, z, level, min(high, 1.15), wrap)
        elif name == "pails": self.pails(x, y, z, level, high, wrap)
        elif name == "drums": self.drums(x, y, z, level)
        elif name == "rolls": self.rolls(x, y, z, level, high, wrap)
        elif name == "bin": self.bin(x, y, z, level, high)
        else: self.wrapped(x, y, z, level, high, name)
        if wrap:
            for p in self.p.all[first:]: p["film"] = True

    # The racking ----------------------------------------------------------------------------------------------------

    def rack(self):
        m, r, tall = self.m, self.r, LEVEL * LEVELS + 0.25
        rear = FRONT + DEPTH
        for i in range(BAYS):
            y = i * BAY
            for x, name in ((FRONT, "post"), (rear, "post")):
                m.add(*self._post(x, y, tall), "post")
                m.box((x, y, 0.004), (0.13, 0.17, 0.008), "steel", 0.001)
                for dx in (-0.045, 0.045):
                    m.lathe((x + dx, y - 0.066, 0.008), [(0, 0.012), (0.011, 0.012), (0.011, 0)][::-1], "steel", 6, smooth=False)
            front = FRONT - 0.04
            for level in range(LEVELS):
                low, high = level * LEVEL, min((level + 1) * LEVEL, tall)
                self.p.quad((front, y + 0.045, low), (0, -0.09, 0), (0, 0, high - low), FINE[level], 0.9, "post")
                self.p.quad((front, y - 0.045, low), (0.08, 0, 0), (0, 0, high - low), FINE[level], 0.9, "post-side")
                self.p.quad((rear - 0.04, y + 0.045, low), (0, -0.09, 0), (0, 0, high - low), 0.2, 1, "rear")
                self.p.quad((rear - 0.04, y - 0.045, low), (0.08, 0, 0), (0, 0, high - low), 0.2, 1, "rear")
            # A steel guard keeps forklifts off the foot, with a band that shines back.
            for skin, pieces in self.guard.items():
                for v, faces, uv, smooth in pieces: m.add(v + (front - 0.009, y, 0), faces, uv + r.random(2) * 5, skin, (r.random(), r.random(), 0.2, 0.2), smooth)
            m.box((front - 0.0515, y, 0.31), (0.001, 0.124, 0.06), "band", 0.0002)
            self.p.quad((front - 0.0515, y + 0.081, 0.002), (0, -0.162, 0), (0, 0, 0.398), 1.1, 1.0, "guard"); self.p.quad((front - 0.0515, y - 0.081, 0.002), (0.0925, 0, 0), (0, 0, 0.398), 1, 0.9, "guard")
            # Its foot with the anchors: seen from above, and the thin edge towards the aisle and the camera.
            self.p.quad((front - 0.097, y + 0.099, 0.0082), (0, -0.198, 0), (0.0455, 0, 0), 1.3, 1.0, "guard-foot"); self.p.quad((front - 0.0515, y - 0.081, 0.0082), (0, -0.018, 0), (0.0925, 0, 0), 1, 1.0, "guard-foot")
            self.p.quad((front - 0.088, y + 0.08, 0.008), (0, -0.16, 0), (0, 0, 0.03), 1.3, 1.0, "anchor"); self.p.quad((front - 0.089, y - 0.0785, 0.008), (0.028, 0, 0), (0, 0, 0.03), 1.3, 1.0, "anchor")
            # Struts between front and rear.
            zs = np.arange(0.25, tall - 0.2, 0.95)
            for k, z in enumerate(zs):
                m.box((FRONT + DEPTH / 2, y, z), (DEPTH - 0.06, 0.03, 0.045), "brace", 0.002, grain=0)
                level = min(int(z / LEVEL), LEVELS - 1); fine = 0.55 * FINE[level]
                self.p.quad((FRONT + 0.03, y - 0.015, z - 0.0225), (DEPTH - 0.06, 0, 0), (0, 0, 0.045), fine, 1, "strut")
                if k + 1 < len(zs):
                    a, b = (z + 0.03, zs[k + 1] - 0.03) if k % 2 else (zs[k + 1] - 0.03, z + 0.03)
                    way = np.array([DEPTH - 0.1, 0, b - a]); long = np.linalg.norm(way); way /= long; side = np.array([-way[2], 0, way[0]]) * 0.0225
                    start = np.array([FRONT + 0.05, y - 0.012, a]); v = [start - side, start + way * long - side, start + way * long + side, start + side]
                    back = [p + (0, 0.024, 0) for p in v]
                    m.add(v + back, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [2, 6, 7, 3]], [(0, 0), (long, 0), (long, 0.045), (0, 0.045)] * 4, "brace")
                    self.p.quad(v[0], v[1] - v[0], v[3] - v[0], fine, 1, "strut")
            for level in range(LEVELS):
                self.p.quad((rear + 0.05, y + BAY, level * LEVEL), (0, -BAY, 0), (0, 0, LEVEL), 0.2 if level < 2 else 0.08, 1, "back")
            for level in range(1, LEVELS + 1):
                z = level * LEVEL; mid = y + BAY / 2; long = BAY - 0.09; fine = FINE[min(level, LEVELS - 1)]
                if level == LEVELS: continue
                m.box((front + 0.031, mid, z + 0.035), (0.05, long, 0.07), "beam", 0.003, grain=1); m.box((front + 0.035, mid, z + 0.0925), (0.05, long, 0.045), "beam", 0.003, grain=1)
                self.p.quad((front + 0.006, y + BAY - 0.045, z), (0, -long, 0), (0, 0, BEAM), fine, 0.6, "beam"); self.p.quad((front + 0.006, y + 0.045, z), (0, long, 0), (0.05, 0, 0), fine * 0.6, 0.5, "beam-under")
                m.box((rear, mid, z + 0.0575), (0.05, long, BEAM), "beam", 0.003, grain=1); self.p.quad((rear - 0.025, y + BAY - 0.045, z), (0, -long, 0), (0, 0, BEAM), 0.2, 0.7, "rear"); self.p.quad((rear - 0.025, y + 0.045, z), (0, long, 0), (0.05, 0, 0), 0.2, 0.5, "rear")
                for s in (0, 1):
                    at = y + (0.066 if s == 0 else BAY - 0.066)
                    m.box((front - 0.002, at, z + 0.035), (0.007, 0.05, 0.2), "beam", 0.002)
                    m.lathe((front - 0.004, at, z + 0.115), [(0.0, -0.005), (0.007, -0.004), (0.009, 0.0)], "steel", 10, axis=0)
                    self.p.quad((front - 0.0056, at + 0.025, z - 0.065), (0, -0.05, 0), (0, 0, 0.2), fine, 0.9, "plate")
                for slot in range(3): self.label(front + 0.0045, y + 0.5 + slot * 0.9, z + 0.034, 0.115, 0.115, 13 + int(r.integers(0, 3)), r.normal(0, 0.008))

    def _post(self, x, y, tall):
        """Folded steel: open to the rear, with a groove down the front."""
        w, d, t, g = 0.045, 0.04, 0.004, 0.006
        outline = [(-d + g, 0.0), (-d + g, 0.007), (-d, 0.012), (-d, w - 0.004), (-d + 0.004, w), (d, w), (d, w - 0.014), (d - t, w - 0.014), (d - t, w - t), (-d + t, w - t), (-d + t + g, 0.0)]
        outline += [(a, -b) for a, b in outline[1:-1][::-1]]
        n = len(outline); v = [(x + a, y + b, 0) for a, b in outline] + [(x + a, y + b, tall) for a, b in outline]
        faces, uv = [], []
        for k in range(n):
            j = (k + 1) % n; faces.append([k, k + n, j + n, j])
            # Slots show where the face looks at the aisle. Everywhere else the texture is moved out of their way.
            front = outline[k][0] < -d + g + 0.001 and outline[j][0] < -d + g + 0.001; off = 0.0 if front else 0.4
            uv += [(outline[k][1] + off, 0), (outline[k][1] + off, tall), (outline[j][1] + off, tall), (outline[j][1] + off, 0)]
        return v, faces, uv

    # The roof -------------------------------------------------------------------------------------------------------

    def roof(self):
        m = self.m; wide = 2.75
        for i in range(2):
            y = i * 5.6 + 2.8 * 0 + 5.6 - 0.2
            for z, s in ((14.1, 0.08), (14.8, 0.08)): m.box((wide / 2, y, z), (wide, s, s), "truss", 0.003, grain=0)
            self.p.quad((0, y - 0.04, 14.06), (wide, 0, 0), (0, 0, 0.08), 0.24, 1, "truss"); self.p.quad((0, y - 0.04, 14.06), (0, 0.08, 0), (wide, 0, 0), 0.2, 1, "truss"); self.p.quad((0, y - 0.04, 14.76), (wide, 0, 0), (0, 0, 0.08), 0.2, 1, "truss")
            for k in range(5):
                a = np.array([k * 0.55, y - 0.02, 14.14 if k % 2 else 14.76]); b = np.array([(k + 1) * 0.55, y - 0.02, 14.76 if k % 2 else 14.14]); way = (b - a) / np.linalg.norm(b - a); side = np.array([-way[2], 0, way[0]]) * 0.022
                v = [a - side, b - side, b + side, a + side]; m.add(v + [p + (0, 0.04, 0) for p in v], [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [2, 6, 7, 3]], np.zeros((16, 2)), "truss"); self.p.quad(v[0], v[1] - v[0], v[3] - v[0], 0.2, 1, "truss")
            # Lamp housing: wings on both sides of the light, a back, and two wires. The light itself is drawn live.
            start = i * 5.6 + 1.5 + 1.2 - 2.1; long = 4.2
            m.add([(0.152, start, LAMP + 0.004), (0.152, start + long, LAMP + 0.004), (0.26, start + long, LAMP - 0.055), (0.26, start, LAMP - 0.055)], [[0, 1, 2, 3]], np.zeros((4, 2)), "housing")
            self.p.quad((0.152, start, LAMP + 0.003), (0, long, 0), (0.108, 0, -0.058), 0.3, 0.6, "housing")
            m.box((0.13, start + long / 2, LAMP + 0.045), (0.27, long, 0.07), "housing", 0.004); self.p.quad((0, start, LAMP + 0.01), (0.265, 0, 0), (0, 0, 0.07), 0.3, 1, "housing")
            m.box((0.13, start - 0.004, LAMP - 0.02), (0.26, 0.006, 0.07), "housing", 0.002); self.p.quad((0, start - 0.008, LAMP - 0.055), (0.26, 0, 0), (0, 0, 0.07), 0.3, 1, "housing")
        for y in np.arange(0.7, LONG, 1.4):
            m.box((wide / 2, y, 14.87), (wide, 0.06, 0.1), "truss", 0.002, grain=0)
        self.p.quad((0, 0, 14.82), (0, LONG, 0), (wide, 0, 0), 0.12, 1, "deck")
        m.box((wide / 2, LONG / 2, 14.93), (wide, LONG, 0.02), "roof", 0.001)
        # A pipe of the sprinklers and a tray of cables run down the aisle.
        m.lathe((0.74, 0, 13.86), [(0.034, 0), (0.034, LONG)], "pipe", 14); v = m.v[-1]; v[:] = np.stack([v[:, 0], v[:, 2] - 13.86, 13.86 + v[:, 1]], 1)
        self.p.quad((0.706, 0, 13.826), (0, LONG, 0), (0.068, 0, 0), 0.3, 0.5, "pipe"); self.p.quad((0.706, LONG, 13.826), (0, -LONG, 0), (0, 0, 0.068), 0.24, 0.4, "pipe")
        m.box((1.2, LONG / 2, 13.93), (0.22, LONG, 0.012), "steel", 0.002, grain=1)
        for s in (-1, 1): m.box((1.2 + s * 0.11, LONG / 2, 13.96), (0.006, LONG, 0.07), "steel", 0.001, grain=1)
        self.p.quad((1.09, 0, 13.923), (0, LONG, 0), (0.22, 0, 0), 0.24, 0.5, "tray"); self.p.quad((1.086, LONG, 13.924), (0, -LONG, 0), (0, 0, 0.07), 0.24, 0.4, "tray")
