"""
Bakes the path-traced aisle into one picture sheet and writes the flat patches that show it on the web.

    python bake.py out-folder 3072 16      # folder, size of the sheet, samples (each point of the sheet gets four times as many)
"""
import json
import math
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy
import addon_utils
import numpy as np
from mathutils import Matrix

import parts
import scene as stage
from parts import BAY, BAYS, LEVEL, LEVELS, LONG

GAP = 3  # points left free between two pieces of the sheet


def pack(patches, size, density):
    """Lays all patches on the sheet, highest first, each as low as it goes. Returns None if they do not fit."""
    boxes = []
    for i, p in enumerate(patches):
        w = max(3, math.ceil(p["size"][0] * p["fine"][0] * density)); h = max(3, math.ceil(p["size"][1] * p["fine"][1] * density))
        turned = h > w
        boxes.append((min(w, h), max(w, h), i, turned))
    boxes.sort(reverse=True)
    line = [(0, 0, size)]  # the skyline: from x, at height y, this wide
    places = [None] * len(patches)
    for high, wide, i, turned in boxes:
        w, h = wide + GAP, high + GAP; best = None
        for k in range(len(line)):
            x = line[k][0]
            if x + w > size: break
            y, left, j = 0, w, k
            while left > 0:
                y = max(y, line[j][1]); left -= line[j][2]; j += 1
            if y + h > size: continue
            if best is None or (y, x) < best[:2]: best = (y, x, k)
        if best is None: return None
        y, x, k = best; places[i] = (x, y, wide, high, turned)
        new = [(x, y + h, w)]; end = x + w; rest = []
        for a, b, c in line[k:]:
            if a + c <= end: continue
            rest.append((max(a, end), b, a + c - max(a, end)))
        line = line[:k] + new + rest
        flat = [line[0]]
        for a, b, c in line[1:]:
            if flat[-1][1] == b: flat[-1] = (flat[-1][0], b, flat[-1][2] + c)
            else: flat.append((a, b, c))
        line = flat
    return places


def fit(patches, size):
    low, high = 40.0, 1600.0
    for _ in range(11):
        middle = (low + high) / 2
        if pack(patches, size, middle): low = middle
        else: high = middle
    return low, pack(patches, size, low)


def corners(patch, place, size):
    """Points, picture coordinates and quads of one patch."""
    points = patch["points"]; rows, columns = points.shape[:2]; x, y, wide, high, turned = place
    u, v = np.meshgrid(np.linspace(0, 1, columns), np.linspace(0, 1, rows))
    if turned: across, up = v, 1 - u
    else: across, up = u, v
    uv = np.stack([(x + across * wide) / size, (y + up * high) / size], -1)
    quads = [(r * columns + c, r * columns + c + 1, (r + 1) * columns + c + 1, (r + 1) * columns + c) for r in range(rows - 1) for c in range(columns - 1)]
    return points.reshape(-1, 3), uv.reshape(-1, 2), quads


def build(name, chosen, patches, places, size, material):
    v, uv, faces = [], [], []; count = 0
    for i in chosen:
        p, t, q = corners(patches[i], places[i], size); v.append(p); uv += [t[k] for f in q for k in f]; faces += [tuple(k + count for k in f) for f in q]; count += len(p)
    mesh = bpy.data.meshes.new(name); mesh.from_pydata(np.concatenate(v).tolist(), [], faces)
    layer = mesh.uv_layers.new(name="UVMap"); layer.data.foreach_set("uv", np.asarray(uv, np.float32).ravel())
    mesh.materials.append(material); mesh.update()
    return stage.put(name, mesh, Matrix.Translation((0, stage.START, 0)))


def main():
    out, size, samples = Path(sys.argv[1]).resolve(), int(sys.argv[2]), int(sys.argv[3]); out.mkdir(exist_ok=True, parents=True); began = time.time()
    stage.fresh(); made, skins = stage.aisle(); mesh = made.m.build("aisle", skins); patches = made.p.all
    density, places = fit(patches, size); used = sum(p[2] * p[3] for p in places) / size ** 2
    print(f"{len(patches)} patches, {density:.0f} points per metre, {used:.0%} of the sheet used", flush=True)
    film = made.f.build("film", skins); stage.hall(mesh, film, skins, 2, 3, (stage.START - 22, stage.START + LONG + 22)); scene = stage.engine(samples, False); scene.cycles.use_adaptive_sampling = False
    fine = size * 2; count = fine * fine * 4
    material = bpy.data.materials.new("sheet"); material.use_nodes = True; node = material.node_tree.nodes.new("ShaderNodeTexImage"); material.node_tree.nodes.active = node

    def sheet(name):
        """An empty sheet. What stays below 0 has never been hit."""
        made = bpy.data.images.new(name, fine, fine, alpha=True, float_buffer=True); made.colorspace_settings.name = "Linear Rec.709"
        made.pixels.foreach_set(np.full(count, -1, np.float32)); made.update(); node.image = made
        return made

    def read(made):
        data = np.empty(count, np.float32); made.pixels.foreach_get(data); bpy.data.images.remove(made)
        return data.reshape(fine, fine, 4)[:, :, :3]

    goods = sheet("goods")

    # Shine depends on where the eye is. Low goods are seen from a few steps away, high ones only from further off.
    groups = {}
    for i, p in enumerate(patches):
        middle = p["points"].reshape(-1, 3).mean(0); level = min(int(middle[2] / LEVEL + 0.02), LEVELS); bay = min(max(int(middle[1] / BAY), 0), BAYS - 1)
        if p["kind"] == "back": key = ("back", bay // 2)
        elif level >= 3: key = ("far", 0)
        else: key = ("near" if level < 2 else "mid", bay)
        groups.setdefault(key, []).append(i)
    source = bpy.data.objects["right0"]; behind = bpy.data.objects["behind-right0"]; behind2 = bpy.data.objects["behind-right-1"]
    eye = stage.camera(0, 0, 1.25); bake = scene.render.bake; bake.view_from = "ACTIVE_CAMERA"; bake.target = "IMAGE_TEXTURES"

    def expose(sources, what, only=lambda i: True, room=(0.05, 0.17)):
        for (kind, bay), chosen in sorted(groups.items()):
            chosen = [i for i in chosen if only(i)]
            if not chosen: continue
            away = {"near": 3.6, "mid": 8.5, "far": 21, "back": 5}[kind]; middle = stage.START + (LONG / 2 if kind == "far" else (bay + 0.5) * BAY * (2 if kind == "back" else 1))
            eye.location = (0, middle - away, 1.25); bpy.context.view_layer.update()
            proxy = build(f"{kind}{bay}", chosen, patches, places, size, material)
            for o in bpy.context.scene.objects: o.select_set(False)
            for o in ([behind, behind2] if kind == "back" else sources) + [proxy]: o.select_set(True)
            bpy.context.view_layer.objects.active = proxy
            bpy.ops.object.bake(type=what, use_selected_to_active=True, cage_extrusion=0.0 if kind == "back" else room[0], max_ray_distance=1.4 if kind == "back" else room[1], margin=0, use_clear=False)
            bpy.data.objects.remove(proxy); print(what, kind, bay, len(chosen), f"{time.time() - began:.0f} s", flush=True)

    wrapped = lambda i: patches[i].get("film", False)
    expose([source], "COMBINED"); data = read(goods)
    # Light does not pass see-through surfaces here. So the film is baked by itself, and once more for what it lets through.
    skin = bpy.data.objects["film-right0"]; shine = sheet("shine"); expose([skin], "COMBINED", wrapped); shine = read(shine)
    through = sheet("through"); film.materials.clear(); film.materials.append(skins["through"]); scene.cycles.samples = 1; expose([skin], "EMIT", wrapped); through = read(through)
    over = shine[:, :, :1] > -0.5; under = data[:, :, :1] > -0.5
    data = np.where(over, np.where(under, data, 0) * through.clip(0, 1) + shine, data); hit = (over | under)[:, :, 0]
    np.save(out / "hit.npy", hit); np.save(out / "raw.npy", data.astype(np.float16)); print("saved", f"{time.time() - began:.0f} s", flush=True)
    v, uv, faces = [], [], []; count = 0
    for p, place in zip(patches, places):
        a, b, q = corners(p, place, size); v.append(a); uv.append(b); faces += [[k + count for k in f] for f in q]; count += len(a)
    np.savez(out / "patches.npz", v=np.concatenate(v), uv=np.concatenate(uv), quads=np.array(faces), density=density)
    json.dump([{"kind": p["kind"], "place": list(map(int, place[:4])), "turned": bool(place[4]), "film": p.get("film", False)} for p, place in zip(patches, places)], open(out / "places.json", "w"))
    print(f"done in {time.time() - began:.0f} s")


main()
