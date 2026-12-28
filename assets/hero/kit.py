"""
Parts of a warehouse, in metres: racking, pallets and what stands on them. Every part is built twice: once in full detail for
the light, and once as a few flat patches that carry the finished picture of it on the web.

A part faces -x, where the aisle is. y runs along the aisle, away from the camera, z is up.
"""
import math

import bpy
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

from sources import KIT, model, scan

TAU = 2 * math.pi


# Shapes -------------------------------------------------------------------------------------------------------------

def _chamfered():
    """Corners, faces and the side each face of a box with broken edges belongs to. Corner i keeps three points, one per side."""
    signs = np.array([[(-1, 1)[i >> a & 1] for a in range(3)] for i in range(8)], float)
    faces, sides = [], []
    for a in range(3):
        b, c = [k for k in range(3) if k != a]
        for s in (0, 1):
            ring = [(s << a) | (p << b) | (q << c) for p, q in ((0, 0), (1, 0), (1, 1), (0, 1))]
            faces.append([k * 3 + a for k in ring]); sides.append(a)
        for p in (0, 1):
            for q in (0, 1):
                low = (p << b) | (q << c); high = low | (1 << a)
                faces.append([low * 3 + b, high * 3 + b, high * 3 + c, low * 3 + c]); sides.append(b)
    for k in range(8):
        faces.append([k * 3, k * 3 + 1, k * 3 + 2]); sides.append(2)
    return signs, faces, sides


SIGNS, BOX_FACES, BOX_SIDES = _chamfered()


class Mesh:
    """Everything of one kind goes into one mesh. `rnd` gives every piece four random numbers that the materials can use."""

    def __init__(self, seed=1):
        self.v, self.loops, self.starts, self.uv, self.mark, self.mat, self.rnd, self.smooth = [], [], [], [], [], [], [], []
        self.count = self.corners = 0
        self.names = []
        self.random = np.random.default_rng(seed)

    def material(self, name):
        if name not in self.names:
            self.names.append(name)
        return self.names.index(name)

    def add(self, v, faces, uv, name, rnd=None, smooth=False, mark=None):
        """`faces` are lists of corners, `uv` one pair per corner of every face, in metres."""
        v = np.asarray(v, float)
        lengths = [len(f) for f in faces]
        self.loops.append(np.concatenate([np.asarray(f) for f in faces]) + self.count)
        self.starts.append(self.corners + np.concatenate([[0], np.cumsum(lengths)[:-1]]))
        self.uv.append(np.asarray(uv, float))
        self.mark.append(np.full((sum(lengths), 2), -1.0) if mark is None else np.asarray(mark, float))
        self.v.append(v)
        self.mat.append(np.full(len(faces), self.material(name)))
        self.rnd.append(np.tile(self.random.random(4) if rnd is None else np.asarray(rnd, float), (len(v), 1)))
        self.smooth.append(np.full(len(faces), smooth))
        self.count += len(v); self.corners += sum(lengths)

    def box(self, at, size, name, edge=0.002, turn=0.0, grain=2, rnd=None, tilt=0.0):
        """`grain` is the axis that the texture's upright direction follows. `turn` is about z, `tilt` about x."""
        size = np.asarray(size, float); half = size / 2
        edge = min(edge, half.min() * 0.6)
        v = np.repeat(SIGNS * half, 3, axis=0)
        for a in range(3):
            for b in range(3):
                if b != a:
                    v[a::3, b] -= SIGNS[:, b] * edge
        shift = self.random.random(2) * 7
        faces, uv = [], []
        for face, side in zip(BOX_FACES, BOX_SIDES):
            p = v[face]
            normal = np.cross(p[1] - p[0], p[2] - p[0])
            if normal @ p.mean(0) < 0:
                face = face[::-1]; p = p[::-1]
            others = [k for k in range(3) if k != side]
            up = grain if grain in others else others[1]
            across = others[0] if up == others[1] else others[1]
            faces.append(face); uv.append(p[:, [across, up]] + shift)
        if tilt:
            c, s = math.cos(tilt), math.sin(tilt)
            v = v @ np.array([[1, 0, 0], [0, c, s], [0, -s, c]])
        if turn:
            c, s = math.cos(turn), math.sin(turn)
            v = v @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
        self.add(v + np.asarray(at, float), faces, np.concatenate(uv), name, rnd)
        return shift

    def lathe(self, at, profile, name, parts=40, rnd=None, axis=2, smooth=True, name_ends=None):
        """Turns a profile of (radius, height) around an axis."""
        profile = np.asarray(profile, float); n = len(profile)
        angle = np.linspace(0, TAU, parts, endpoint=False)
        ring = np.stack([np.cos(angle), np.sin(angle)], 1)
        v = np.concatenate([np.concatenate([ring * r, np.full((parts, 1), h)], 1) for r, h in profile])
        run = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(profile, axis=0).T))])
        reach = profile[:, 0].max()
        faces, uv = [], []
        for i in range(n - 1):
            for k in range(parts):
                m = (k + 1) % parts
                faces.append([i * parts + k, i * parts + m, (i + 1) * parts + m, (i + 1) * parts + k])
                a, b = angle[k] * reach, (angle[k] + TAU / parts) * reach
                uv += [(a, run[i]), (b, run[i]), (b, run[i + 1]), (a, run[i + 1])]
        if axis == 0:
            v = v[:, [2, 0, 1]]
        self.add(v + np.asarray(at, float), faces, uv, name, rnd, smooth)

    def patch(self, corners, uv, name, rnd=None, mark=None):
        """One flat face, for labels and prints."""
        self.add(corners, [[0, 1, 2, 3]], uv, name, rnd, mark=mark)

    def model(self, part, at, name, turn=0.0, size=1.0, rnd=None):
        """A copy of a loaded model."""
        v, loops, starts, uv = part
        c, s = math.cos(turn), math.sin(turn)
        v = v * size @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]) + np.asarray(at, float)
        self.v.append(v); self.loops.append(loops + self.count); self.starts.append(starts + self.corners); self.uv.append(uv); self.mark.append(np.full((len(loops), 2), -1.0))
        self.mat.append(np.full(len(starts), self.material(name)))
        self.rnd.append(np.tile(self.random.random(4) if rnd is None else np.asarray(rnd, float), (len(v), 1)))
        self.smooth.append(np.full(len(starts), True))
        self.count += len(v); self.corners += len(loops)

    def build(self, name, materials):
        mesh = bpy.data.meshes.new(name)
        v = np.concatenate(self.v); loops = np.concatenate(self.loops); starts = np.concatenate(self.starts)
        mesh.vertices.add(len(v)); mesh.vertices.foreach_set("co", v.astype(np.float32).ravel())
        mesh.loops.add(len(loops)); mesh.loops.foreach_set("vertex_index", loops.astype(np.int32))
        mesh.polygons.add(len(starts)); mesh.polygons.foreach_set("loop_start", starts.astype(np.int32))
        mesh.polygons.foreach_set("material_index", np.concatenate(self.mat).astype(np.int32))
        mesh.polygons.foreach_set("use_smooth", np.concatenate(self.smooth))
        layer = mesh.uv_layers.new(name="UVMap"); layer.data.foreach_set("uv", np.concatenate(self.uv).astype(np.float32).ravel())
        layer = mesh.uv_layers.new(name="Mark"); layer.data.foreach_set("uv", np.concatenate(self.mark).astype(np.float32).ravel())
        rnd = mesh.attributes.new("rnd", "FLOAT_COLOR", "POINT"); rnd.data.foreach_set("color", np.concatenate(self.rnd).astype(np.float32).ravel())
        for each in self.names:
            mesh.materials.append(materials[each])
        mesh.update(calc_edges=True); mesh.validate()
        return mesh


def load(name):
    """A model from Poly Haven as plain arrays, standing on the ground around the origin."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(model(name)))
    new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    made = [o for o in new if o.type == "MESH"][0]
    mesh = made.data
    v = np.empty(len(mesh.vertices) * 3, np.float32); mesh.vertices.foreach_get("co", v)
    v = v.reshape(-1, 3) @ np.array(made.matrix_world.to_3x3()).T + np.array(made.matrix_world.translation)
    loops = np.empty(len(mesh.loops), np.int32); mesh.loops.foreach_get("vertex_index", loops)
    starts = np.empty(len(mesh.polygons), np.int32); mesh.polygons.foreach_get("loop_start", starts)
    uv = np.empty(len(mesh.loops) * 2, np.float32); mesh.uv_layers[0].data.foreach_get("uv", uv)
    material = mesh.materials[0]
    for o in new:
        bpy.data.objects.remove(o)
    v[:, :2] -= (v[:, :2].min(0) + v[:, :2].max(0)) / 2; v[:, 2] -= v[:, 2].min()
    return (v, loops, starts, uv.reshape(-1, 2)), material


def cad(name):
    """A part drawn with Sculta (`cad/`), as plain arrays by material. Its texture lies on it from the three sides, in metres."""
    before = set(bpy.data.objects); made = {}
    bpy.ops.import_scene.gltf(filepath=str(Path(__file__).resolve().parent / "cad" / f"{name}.glb"))
    new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    for o in new:
        if o.type != "MESH": continue
        mesh = o.data; skin = mesh.materials[0].name.split(".")[0]
        v = np.array([o.matrix_world @ p.co for p in mesh.vertices]); faces = [list(p.vertices) for p in mesh.polygons]; uv = []
        for face in faces:
            p = v[face]; side = np.abs(np.cross(p[1] - p[0], p[2] - p[0])).argmax(); uv.append(p[:, [k for k in range(3) if k != side]])
        made.setdefault(skin, []).append((v, faces, np.concatenate(uv), [p.use_smooth for p in mesh.polygons]))
    for o in new: bpy.data.objects.remove(o)
    return made


# Prints -------------------------------------------------------------------------------------------------------------

CELLS = 4  # of the sheet of prints, across and down


def prints(path, seed=3):
    """Labels and marks as they are stuck and stamped on cartons. Bars and lines only: half of the aisle shows them mirrored."""
    random = np.random.default_rng(seed); size = 512
    sheet = Image.new("RGBA", (size * CELLS, size * CELLS), (0, 0, 0, 0))

    def bars(draw, x, y, w, h):
        at = x
        while at < x + w:
            wide = int(random.integers(2, 9)); draw.rectangle([at, y, min(at + wide, x + w), y + h], fill=(18, 18, 20, 255)); at += wide + int(random.integers(3, 10))

    def text(draw, x, y, w, rows, high, tone=(40, 40, 44, 255)):
        for r in range(rows):
            at = x; end = x + w * random.uniform(0.55, 1)
            while at < end:
                word = random.integers(high, high * 5); draw.rectangle([at, y + r * high * 2, min(at + word, end), y + r * high * 2 + high], fill=tone); at += word + high

    for i in range(CELLS * CELLS):
        cell = Image.new("RGBA", (size, size), (0, 0, 0, 0)); draw = ImageDraw.Draw(cell)
        if i < 6:  # shipping labels
            wide, high = ((470, 330), (330, 470), (470, 240), (400, 400), (470, 300), (360, 470))[i]
            x, y = (size - wide) // 2, (size - high) // 2
            draw.rectangle([x, y, x + wide, y + high], fill=(236, 236, 232, 255))
            pad = 20
            text(draw, x + pad, y + pad, wide * 0.55, 3, 9)
            if i % 2: draw.rectangle([x + wide * 0.68, y + pad, x + wide - pad, y + pad + 60], fill=(24, 24, 28, 255))
            draw.line([x, y + high * 0.42, x + wide, y + high * 0.42], fill=(60, 60, 64, 255), width=3)
            bars(draw, x + pad, int(y + high * 0.5), wide - pad * 2, int(high * 0.3))
            text(draw, x + pad * 3, int(y + high * 0.86), wide * 0.6, 1, 11)
        elif i < 10:  # this way up, handle with care: stamped, so no paper around them
            ink = (30, 27, 26, 235)
            if i in (6, 8):
                for x in (150, 362):
                    draw.polygon([(x, 90), (x - 85, 215), (x - 38, 215), (x - 38, 380), (x + 38, 380), (x + 38, 215), (x + 85, 215)], fill=ink)
                draw.rectangle([60, 410, 452, 436], fill=ink)
            elif i == 7:
                draw.pieslice([120, 60, 392, 330], 180, 360, fill=ink); draw.rectangle([248, 180, 264, 400], fill=ink); draw.arc([248, 360, 316, 440], 0, 180, fill=ink, width=16)
            else:
                draw.polygon([(160, 80), (352, 80), (330, 240), (276, 275), (276, 390), (340, 420), (172, 420), (236, 390), (236, 275), (182, 240)], fill=ink)
        elif i < 13:  # lines of print
            text(draw, 30, 150, 450, 4 + i % 3, 18 + (i % 2) * 8, (34, 30, 28, 225))
        else:  # location labels of the beams
            draw.rectangle([6, 140, 506, 372], fill=(232, 233, 235, 255)); bars(draw, 40, 170, 270, 170); text(draw, 335, 190, 140, 3, 26, (20, 20, 24, 255))
        # Printed ink is never perfectly even.
        noise = Image.fromarray((random.normal(238, 16, (size, size)).clip(150, 255)).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
        r, g, b, a = cell.split(); cell = Image.merge("RGBA", (r, g, b, Image.fromarray((np.asarray(a, float) * np.asarray(noise, float) / 255).astype(np.uint8))))
        sheet.paste(cell, ((i % CELLS) * size, (i // CELLS) * size))
    sheet.save(path)


# The papers among the prints, as pixels of their cell: left, top, right, bottom.
PAPER = {i: ((512 - w) // 2, (512 - h) // 2, (512 - w) // 2 + w, (512 - h) // 2 + h) for i, (w, h) in enumerate(((470, 330), (330, 470), (470, 240), (400, 400), (470, 300), (360, 470)))}
PAPER.update({i: (6, 140, 506, 372) for i in (13, 14, 15)})


def cell(i, inset=0.004):
    """Where a print lies on the sheet: left, bottom, right, top."""
    x, y = i % CELLS, i // CELLS
    return (x / CELLS + inset, 1 - (y + 1) / CELLS + inset, (x + 1) / CELLS - inset, 1 - y / CELLS - inset)


# Materials ----------------------------------------------------------------------------------------------------------

class Tree:
    """A short way to write down a node tree."""

    def __init__(self, name):
        self.material = bpy.data.materials.new(name); self.material.use_nodes = True
        self.tree = self.material.node_tree; self.nodes = self.tree.nodes
        self.nodes.clear()
        self.out = self.nodes.new("ShaderNodeOutputMaterial")

    def put(self, socket, value):
        if value is None: return
        if isinstance(value, bpy.types.NodeSocket): self.tree.links.new(value, socket)
        elif isinstance(value, (tuple, list)) and socket.type == "RGBA" and len(value) == 3: socket.default_value = (*value, 1)
        else: socket.default_value = value

    def node(self, kind, inputs=None, out=0, **settings):
        made = self.nodes.new("ShaderNode" + kind)
        for key, value in settings.items(): setattr(made, key, value)
        for key, value in (inputs or {}).items(): self.put(made.inputs[key], value)
        return made.outputs[out]

    def math(self, operation, a, b=None, c=None, clamp=False):
        return self.node("Math", {k: v for k, v in enumerate((a, b, c)) if v is not None}, operation=operation, use_clamp=clamp)

    def mix(self, share, a, b, blend="MIX"):
        made = self.nodes.new("ShaderNodeMix"); made.data_type = "RGBA"; made.blend_type = blend
        self.put(made.inputs[0], share); self.put(made.inputs[6], a); self.put(made.inputs[7], b)
        return made.outputs[2]

    def lerp(self, share, a, b):
        return self.math("ADD", a, self.math("MULTIPLY", share, self.math("SUBTRACT", b, a)))

    def uv(self, scale=1.0, turn=0.0, shift=None):
        at = self.node("UVMap", uv_map="UVMap")
        return self.node("Mapping", {"Vector": at, "Scale": scale if isinstance(scale, tuple) else (scale, scale, 1), "Rotation": (0, 0, turn), **({"Location": shift} if shift else {})})

    def random(self, which):
        colour = self.nodes.new("ShaderNodeAttribute"); colour.attribute_name = "rnd"
        return colour.outputs["Alpha"] if which == 3 else self.node("SeparateColor", {"Color": colour.outputs["Color"]}, which)

    def picture(self, path, at, colour=True, out=0):
        image = bpy.data.images.load(str(path), check_existing=True); image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
        return self.node("TexImage", {"Vector": at}, out, image=image)

    def noise(self, at, scale, detail=4, rough=0.55, out=0):
        return self.node("TexNoise", {"Vector": at, "Scale": scale, "Detail": detail, "Roughness": rough}, out)

    def ramp(self, value, low, high, to_low=0.0, to_high=1.0):
        return self.node("MapRange", {0: value, 1: low, 2: high, 3: to_low, 4: to_high}, interpolation_type="SMOOTHSTEP")

    def bump(self, height, strength=0.5, distance=0.002, normal=None):
        return self.node("Bump", {"Height": height, "Strength": strength, "Distance": distance, "Normal": normal})

    def surface(self, colour, rough=0.5, metal=0.0, normal=None, coat=0.0, specular=0.5, sheen=0.0):
        return self.node("BsdfPrincipled", {"Base Color": colour, "Roughness": rough, "Metallic": metal, "Normal": normal, "Coat Weight": coat, "Coat Roughness": 0.12, "Specular IOR Level": specular})

    def done(self, shader):
        self.tree.links.new(shader, self.out.inputs["Surface"]); return self.material


def grey(t, colour, share):
    """Takes part of the colour away."""
    value = t.node("RGBToBW", {0: colour}); return t.mix(share, colour, value)


def cardboard(name, source, tint, spread, sheet):
    t = Tree(name); at = t.uv(1.6)
    tone = t.lerp(t.random(0), 1 - spread, 1 + spread)
    colour = grey(t, t.picture(scan(source, "Color"), at), 0.58)
    colour = t.mix(1.0, colour, tint, "MULTIPLY")
    # Handling leaves it darker towards the edges and in patches.
    colour = t.mix(1.0, colour, t.node("CombineColor", {0: tone, 1: tone, 2: t.math("MULTIPLY", tone, t.lerp(t.random(1), 0.93, 1.05))}), "MULTIPLY")
    stain = t.ramp(t.noise(t.uv(1.0), 5, 5, 0.6), 0.35, 0.75, 0.82, 1.06)
    colour = t.mix(1.0, colour, t.node("CombineColor", {0: stain, 1: stain, 2: stain}), "MULTIPLY")
    mark = t.picture(sheet, t.node("UVMap", uv_map="Mark")).node; ink = t.math("MULTIPLY", mark.outputs[1], t.math("GREATER_THAN", t.node("SeparateXYZ", {0: t.node("UVMap", uv_map="Mark")}), -0.5))
    colour = t.mix(ink, colour, mark.outputs[0])
    normal = t.node("NormalMap", {"Color": t.picture(scan(source, "NormalGL"), at, False), "Strength": 0.7})
    # Board gives between its edges.
    normal = t.bump(t.noise(t.uv(1.0), 3.2, 2, 0.4), 0.35, 0.03, normal)
    return t.done(t.surface(colour, 0.78, normal=normal, specular=0.35))


def film(name, tint=(0.72, 0.74, 0.77), solid=0.0, base=(0.02, 0.022, 0.026), through=False):
    """
    Stretch film, wound in a slow spiral and pulled tight. Between the corners it lies flat, so a lamp shines back as one soft
    streak. What breaks it up are the lines into which the film is drawn: long, thin, almost level, and hardly ever crossing.
    """
    t = Tree(name)
    flat = t.node("SeparateXYZ", {0: t.node("UVMap", uv_map="UVMap")}); u = flat; v = flat.node.outputs[1]
    lean = t.lerp(t.random(2), -0.05, 0.05)
    along = t.math("ADD", v, t.math("MULTIPLY", u, lean))

    def lines(often, slope, wide, seed, start=0.5, run=1.5):
        """Single lines, one below the other, so many to a metre. Each begins and ends where it likes. 1 on a line, 0 beside it."""
        spot = t.node("CombineXYZ", {0: t.math("MULTIPLY", u, 0.8), 1: t.math("MULTIPLY", v, 0.9), 2: t.math("ADD", t.math("MULTIPLY", t.random(0), 40), seed)})
        down = t.math("MULTIPLY", t.math("ADD", v, t.math("MULTIPLY", u, slope)), often); down = t.math("ADD", down, t.math("MULTIPLY", t.noise(spot, 1.0, 2, 0.5), 3.2))
        row = t.math("FLOOR", down); own = t.node("SeparateColor", {0: t.node("TexWhiteNoise", {0: t.node("CombineXYZ", {0: row, 1: seed, 2: t.math("MULTIPLY", t.random(1), 50)})}, 1)})
        away = t.math("DIVIDE", t.math("ABSOLUTE", t.math("SUBTRACT", t.math("FRACT", down), t.lerp(own, 0.2, 0.8))), often)
        there = t.noise(t.node("CombineXYZ", {0: t.math("ADD", t.math("MULTIPLY", u, run), t.math("MULTIPLY", own.node.outputs[2], 90)), 1: t.math("MULTIPLY", row, 7.3), 2: seed}), 1.0, 1)
        return t.math("MULTIPLY", t.ramp(away, 0.0, t.math("MULTIPLY", wide, t.lerp(own.node.outputs[1], 0.4, 1.0)), 1, 0), t.ramp(there, start, start + 0.12))
    fine = lines(30, lean, 0.0032, 3, 0.46); long = lines(8, t.lerp(t.random(3), 0.03, 0.11), 0.0052, 11, 0.53, 0.9); back = lines(9, t.lerp(t.random(1), -0.12, -0.05), 0.0045, 23, 0.56)
    # Pulled over uneven goods it still gives a little, in waves as wide as the load.
    wave = t.noise(t.node("CombineXYZ", {0: t.math("MULTIPLY", u, 0.9), 1: t.math("MULTIPLY", along, 6.5), 2: t.math("MULTIPLY", t.random(0), 60)}), 1.0, 3, 0.5)
    folds = t.bump(wave, 0.5, 0.012); folds = t.bump(fine, 0.55, 0.0016, folds); folds = t.bump(long, 0.7, 0.003, folds); folds = t.bump(back, 0.55, 0.002, folds)
    # Where it goes round the pallet, below the goods, it gathers.
    gather = t.math("MULTIPLY", t.ramp(v, 0.02, 0.15, 1, 0), t.noise(t.node("CombineXYZ", {0: t.math("MULTIPLY", u, 46), 1: t.math("MULTIPLY", v, 7), 2: t.math("MULTIPLY", t.random(1), 30)}), 1.0, 2, 0.5)); folds = t.bump(gather, 0.8, 0.008, folds)
    # Every turn overlaps the last by half. The edge of the film shows as a line and doubles what it hides.
    turns = t.math("MULTIPLY", along, t.lerp(t.random(1), 3.6, 5.2))
    step = t.math("FRACT", turns)
    edge = t.math("SUBTRACT", 1, t.ramp(step, 0.0, 0.018))
    layers = t.ramp(t.noise(t.node("CombineXYZ", {0: t.math("MULTIPLY", u, 0.4), 1: t.math("FLOOR", turns), 2: t.random(2)}), 1.7, 1), 0.3, 0.7)
    folds = t.bump(edge, 0.6, 0.0016, folds)
    # Drawn out sideways, it is smooth that way and ribbed the other: light runs up and down on it.
    gloss = t.node("BsdfAnisotropic", {"Color": (0.95, 0.97, 1.0), "Roughness": t.lerp(layers, 0.16, 0.26), "Anisotropy": 0.55, "Rotation": 0.25, "Normal": folds, "Tangent": t.node("Tangent", direction_type="UV_MAP", uv_map="UVMap")})
    if solid:
        body = t.node("BsdfDiffuse", {"Color": base, "Normal": folds})
        return t.done(t.node("MixShader", {0: t.math("ADD", 0.04, t.math("MULTIPLY", 0.55, t.node("LayerWeight", {"Blend": 0.25, "Normal": folds}, 1)), clamp=True), 1: body, 2: gloss}))
    # Where it is drawn into a line, the film lies double and turns white.
    veil = t.math("ADD", t.lerp(layers, 0.06, 0.15), t.math("ADD", t.math("MULTIPLY", edge, 0.16), t.math("ADD", t.math("MULTIPLY", t.math("MAXIMUM", fine, back), 0.2), t.math("MULTIPLY", long, 0.24))), clamp=True)
    milk = t.node("BsdfDiffuse", {"Color": tint, "Normal": folds})
    clear = t.node("BsdfTransparent", {"Color": (0.95, 0.96, 0.97)})
    body = t.node("MixShader", {0: veil, 1: clear, 2: milk})
    shine = t.math("ADD", 0.035, t.math("MULTIPLY", 0.5, t.node("LayerWeight", {"Blend": 0.22, "Normal": folds}, 1)), clamp=True)
    if through: return t.done(t.node("Emission", {"Color": t.math("MULTIPLY", t.math("SUBTRACT", 1, veil), t.math("SUBTRACT", 1, shine)), "Strength": 0.96}))
    return t.done(t.node("MixShader", {0: shine, 1: body, 2: gloss}))


def painted(name, colour, rough=0.42, worn=0.25, holes=False, hit=False):
    """Powder-coated steel with scuffs. `holes`: the two rows of slots of a rack post. `hit`: forklifts have brushed against it."""
    t = Tree(name); at = t.uv(1.0); fresh = t.node("RGB"); fresh.default_value = (*colour, 1)
    dirt = t.noise(at, 7, 6, 0.65); fine = t.noise(at, 46, 4, 0.6)
    tint = t.mix(t.ramp(dirt, 0.42, 0.75), fresh, tuple(c * 0.62 for c in colour))
    scratch = t.math("MULTIPLY", t.ramp(fine, 0.62, 0.72), t.ramp(dirt, 0.5, 0.7))
    tint = t.mix(t.math("MULTIPLY", scratch, worn), tint, (0.32, 0.32, 0.33))
    if hit:
        # Tyres and forks touch it a hand above the floor: rubber stays on, and scratches run level through the paint.
        high = t.node("SeparateXYZ", {0: t.node("NewGeometry")}, 2); low = t.math("MULTIPLY", t.ramp(high, 0.02, 0.09), t.ramp(high, 0.2, 0.36, 1, 0))
        flat = t.node("SeparateXYZ", {0: t.node("UVMap", uv_map="UVMap")}); level = lambda wide, thin, seed: t.noise(t.node("CombineXYZ", {0: t.math("MULTIPLY", flat, wide), 1: t.math("MULTIPLY", flat.node.outputs[1], thin), 2: seed}), 1.0, 4, 0.6)
        tint = t.mix(t.math("MULTIPLY", t.math("MULTIPLY", t.ramp(level(7, 38, 3), 0.5, 0.68), low), 0.8), tint, (0.035, 0.035, 0.037))
        tint = t.mix(t.math("MULTIPLY", t.ramp(level(5, 190, 9), 0.62, 0.68), low), tint, (0.16, 0.16, 0.17))
        tint = t.mix(t.math("MULTIPLY", t.ramp(high, 0.004, 0.03, 1, 0), 0.55), tint, (0.05, 0.05, 0.052))
    normal = t.bump(t.noise(at, 210, 2), 0.05, 0.0004)
    shader = t.surface(tint, t.math("ADD", rough, t.math("MULTIPLY", t.math("SUBTRACT", dirt, 0.5), 0.3)), normal=normal)
    if holes:
        flat = t.node("SeparateXYZ", {0: t.node("UVMap", uv_map="UVMap")}); v = flat.node.outputs[1]
        x = t.math("SUBTRACT", t.math("ABSOLUTE", flat), 0.021)
        y = t.math("MULTIPLY", t.math("SUBTRACT", t.math("FRACT", t.math("DIVIDE", v, 0.05)), 0.5), 0.05)
        far = t.math("MAXIMUM", t.math("SUBTRACT", t.math("ABSOLUTE", x), 0.0058), t.math("SUBTRACT", t.math("ABSOLUTE", y), 0.0125))
        shader = t.node("MixShader", {0: t.ramp(far, -0.0006, 0.0006), 1: t.node("BsdfDiffuse", {"Color": (0.002, 0.002, 0.003)}), 2: shader})
    return t.done(shader)


def materials():
    """All of them by name. The models bring their own shapes, but most get another skin."""
    KIT.joinpath("made").mkdir(exist_ok=True); sheet = KIT / "made" / "prints.png"; prints(sheet)
    made = {
        "kraft": cardboard("kraft", "Cardboard002", (0.92, 0.88, 0.85), 0.18, sheet),
        "kraft2": cardboard("kraft2", "Cardboard004", (0.78, 0.74, 0.72), 0.16, sheet),
        "white": cardboard("white", "Paper002", (1.0, 1.0, 1.0), 0.06, sheet),
        "film": film("film"),
        "through": film("through", through=True),
        "blackfilm": film("blackfilm", solid=1.0),
        "whitefilm": film("whitefilm", solid=1.0, base=(0.42, 0.435, 0.46)),
        "post": painted("post", (0.017, 0.021, 0.031), 0.4, 0.35, holes=True),
        "brace": painted("brace", (0.019, 0.024, 0.035), 0.45, 0.3),
        "beam": painted("beam", (0.30, 0.312, 0.33), 0.42, 0.12),
        "steel": painted("steel", (0.30, 0.31, 0.33), 0.38, 0.0),
        "guard": painted("guard", (0.34, 0.345, 0.35), 0.5, 0.15, hit=True),
        "roof": painted("roof", (0.09, 0.095, 0.105), 0.5, 0.0),
        "truss": painted("truss", (0.26, 0.27, 0.29), 0.5, 0.0),
    }

    t = Tree("tape"); at = t.uv((1, 1, 1)); wave = t.bump(t.noise(at, 30, 3), 0.25, 0.002)
    made["tape"] = t.done(t.surface(t.mix(t.random(0), (0.33, 0.22, 0.13), (0.42, 0.31, 0.2)), 0.24, normal=wave, specular=0.6))

    # The band on the guards shines back: a fine honeycomb of cells under clear plastic.
    t = Tree("band"); at = t.uv(1.0); comb = t.ramp(t.node("TexVoronoi", {"Vector": at, "Scale": 240}, 0, feature="DISTANCE_TO_EDGE"), 0.02, 0.07); made["band"] = t.done(t.surface(t.mix(comb, (0.4, 0.4, 0.41), (0.74, 0.75, 0.76)), 0.22, specular=0.6))

    t = Tree("paper"); made["paper"] = t.done(t.surface(t.picture(sheet, t.node("UVMap", uv_map="Mark")), 0.5))

    t = Tree("wood"); at = t.uv((0.5, 0.5, 1), math.pi / 2)
    colour = t.mix(t.random(0), t.picture(scan("raw_plank_wall", "Color"), at), t.picture(scan("rough_wood", "Color"), t.uv(0.9)))
    tone = t.lerp(t.random(1), 0.55, 1.0)
    colour = t.mix(1.0, grey(t, colour, 0.35), t.node("CombineColor", {0: tone, 1: tone, 2: tone}), "MULTIPLY")
    made["wood"] = t.done(t.surface(colour, 0.82, normal=t.node("NormalMap", {"Color": t.picture(scan("rough_wood", "NormalGL"), t.uv(0.9), False), "Strength": 0.8}), specular=0.25))
    t = Tree("block"); at = t.uv(1.4)
    made["block"] = t.done(t.surface(t.mix(1.0, grey(t, t.picture(scan("oriented_strand_board", "Color"), at), 0.4), (0.62, 0.6, 0.58), "MULTIPLY"), 0.9, normal=t.node("NormalMap", {"Color": t.picture(scan("oriented_strand_board", "NormalGL"), at, False), "Strength": 0.8}), specular=0.2))

    # Pails: white, grey or navy plastic with a printed sleeve.
    t = Tree("pail"); high = t.node("SeparateXYZ", {0: t.node("UVMap", uv_map="UVMap")}).node.outputs[1]
    body = t.mix(t.ramp(t.random(0), 0.55, 0.56), (0.62, 0.63, 0.64), t.mix(t.ramp(t.random(0), 0.8, 0.81), (0.02, 0.03, 0.055), (0.05, 0.052, 0.056)))
    sleeve = t.math("MULTIPLY", t.ramp(high, 0.075, 0.077), t.math("SUBTRACT", 1, t.ramp(high, 0.262, 0.264)))
    stripe = t.math("MULTIPLY", t.ramp(high, 0.10, 0.102), t.math("SUBTRACT", 1, t.ramp(high, 0.15, 0.152)))
    label = t.mix(stripe, (0.7, 0.71, 0.72), (0.012, 0.022, 0.05))
    made["pail"] = t.done(t.surface(t.mix(sleeve, body, label), t.lerp(sleeve, 0.34, 0.28), normal=t.bump(t.noise(t.uv(1.0), 9, 3), 0.2, 0.002)))
    t = Tree("lid"); made["lid"] = t.done(t.surface(t.mix(t.ramp(t.random(0), 0.55, 0.56), (0.62, 0.63, 0.64), (0.05, 0.052, 0.06)), 0.36))

    # Rolls of foil, seen from their ends: layer upon layer around a tube of board.
    t = Tree("roll"); at = t.node("UVMap", uv_map="UVMap"); flat = t.node("SeparateXYZ", {0: at}); radius = t.math("SQRT", t.math("ADD", t.math("MULTIPLY", flat, flat), t.math("MULTIPLY", flat.node.outputs[1], flat.node.outputs[1])))
    ring = t.noise(t.node("CombineXYZ", {0: t.math("MULTIPLY", radius, 260), 1: t.math("MULTIPLY", t.random(0), 50)}), 1.0, 3, 0.7)
    colour = t.mix(t.ramp(t.random(1), 0.49, 0.51), (0.018, 0.02, 0.024), (0.34, 0.35, 0.37))
    colour = t.mix(1.0, colour, t.node("CombineColor", {k: t.ramp(ring, 0.25, 0.75, 0.55, 1.35) for k in range(3)}), "MULTIPLY")
    made["roll"] = t.done(t.surface(colour, 0.35, normal=t.bump(ring, 0.5, 0.002)))
    t = Tree("rollside"); made["rollside"] = t.done(t.surface(t.mix(t.ramp(t.random(1), 0.49, 0.51), (0.018, 0.02, 0.024), (0.34, 0.35, 0.37)), 0.25, normal=t.bump(t.noise(t.uv((1, 9, 1)), 3, 4), 0.4, 0.004)))

    t = Tree("lamp"); 
    # Lamps for narrow aisles throw their light down, so that the upper levels do not burn out.
    face = t.node("NewGeometry"); down = t.math("ABSOLUTE", t.node("VectorMath", {0: face.node.outputs["Incoming"], 1: face.node.outputs["True Normal"]}, 1, operation="DOT_PRODUCT"))
    made["lamp"] = t.done(t.node("Emission", {"Color": (0.76, 0.81, 0.855), "Strength": t.math("MULTIPLY", 150, t.math("POWER", down, 2.2))}))
    t = Tree("housing"); made["housing"] = t.done(t.surface((0.5, 0.51, 0.53), 0.4))
    t = Tree("cable"); made["cable"] = t.done(t.surface((0.02, 0.02, 0.022), 0.5))
    t = Tree("pipe"); made["pipe"] = t.done(t.surface((0.42, 0.42, 0.43), 0.35, normal=None))
    t = Tree("dark"); made["dark"] = t.done(t.surface((0.02, 0.022, 0.026), 0.8))
    t = Tree("ground"); at = t.node("TexCoord", None, 3)
    made["ground"] = t.done(t.surface((0.10, 0.103, 0.108), t.ramp(t.noise(at, 0.9, 6), 0.3, 0.7, 0.10, 0.22)))
    return made


def skins(made, bag, drum):
    """Materials for the two models: the drum keeps its paint, the sack gets plain paper instead of a brand."""
    def picture_of(material, kind):
        for n in material.node_tree.nodes:
            if n.type == "TEX_IMAGE" and kind in n.image.name.lower(): return n.image
        raise LookupError((kind, [n.image.name for n in material.node_tree.nodes if n.type == "TEX_IMAGE"]))
    for name, tone_a, tone_b in (("sack", (0.62, 0.60, 0.57), (0.40, 0.36, 0.32)), ("sackwhite", (0.72, 0.72, 0.71), (0.6, 0.61, 0.62))):
        t = Tree(name); at = t.node("UVMap", uv_map="UVMap")
        shade = t.ramp(t.noise(at, 6, 4), 0.25, 0.75, 0.78, 1.05)
        paper = t.picture(scan("Paper002", "Color"), t.node("Mapping", {0: at, "Scale": (3, 3, 1)}))
        colour = t.mix(1.0, paper, t.mix(t.random(0), tone_a, tone_b), "MULTIPLY")
        colour = t.mix(1.0, colour, t.node("CombineColor", {0: shade, 1: shade, 2: shade}), "MULTIPLY")
        made[name] = t.done(t.surface(colour, 0.72, normal=t.node("NormalMap", {"Color": t.node("TexImage", {0: at}, image=picture_of(bag, "nor")), "Strength": 1.6}), specular=0.3))
    t = Tree("drum"); at = t.node("UVMap", uv_map="UVMap"); paint = grey(t, t.node("TexImage", {0: at}, image=picture_of(drum, "diff")), 0.72)
    made["drum"] = t.done(t.surface(t.mix(1.0, paint, (0.5, 0.52, 0.57), "MULTIPLY"), t.node("SeparateColor", {0: t.node("TexImage", {0: at}, image=picture_of(drum, "rough"))}, 1), 0.0, t.node("NormalMap", {"Color": t.node("TexImage", {0: at}, image=picture_of(drum, "nor"))})))
