"""
The hall at the end of every page: finished, empty, at night. Its lamps come on bay by bay, from the far end.

One render keeps the light of each group of lamps apart. `develop.py` adds them up, so every step of the switching on is the
same picture with more lamps in it. All sizes are in metres: x across, y into the hall, z up.

    pip install "bpy>=5" numpy pillow
    python hall.py wide out/wide 0.25 32       # framing, folder, size (1 is final), samples

A fifth and sixth value render only a part of the height, for a close look: 0.2 0.5 is from 20 to 50 % seen from below.

`../pour/scene.py` builds the same hall for the floor that is coated on the homepage, and stands closer to the ground.
"""
import math
import random
import sys
from pathlib import Path

import bpy
import addon_utils
from mathutils import Matrix, Vector

# Pixels, height of the eye, where it stands, how it turns, focal length on a 36 mm frame, and the shift of the lens.
FRAMES = {
    "wide": dict(size=(3840, 1600), eye=(0.0, 0.0, 1.0), turn=0.245, lens=20, shift=(0.0, -0.03)),
    "tall": dict(size=(1500, 2000), eye=(2.0, 0.0, 1.0), turn=-0.06, lens=30, shift=(0.0, -0.16)),
}
BAY, BAYS = 6.0, 9
# The wall on the left is close, so the floor in front of it stays dark. That is where the text stands.
LEFT, RIGHT, FAR = -6.0, 27.0, BAY * BAYS + 1.5
EAVES, RIDGE, HANG = 8.4, 9.8, 7.3
ROWS = (1.4, 6.2, 11.0, 15.8, 20.6)
COLUMNS = (LEFT + 0.35, 8.6, RIGHT - 0.35)
# Which bays share a switch, from the far end.
GROUPS = ((8, 7, 6), (5, 4), (3,), (2,), (1, 0))

bpy.ops.wm.read_factory_settings(use_empty=True)
addon_utils.enable("cycles")
scene = bpy.context.scene
layer = bpy.context.view_layer


def material(name, colour, rough=0.6, metal=0.0, glow=0.0):
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    main = made.node_tree.nodes["Principled BSDF"]
    main.inputs["Base Color"].default_value = (*colour, 1)
    main.inputs["Roughness"].default_value = rough
    main.inputs["Metallic"].default_value = metal
    if glow:
        main.inputs["Emission Color"].default_value = (*colour, 1)
        main.inputs["Emission Strength"].default_value = glow
    return made


def concrete():
    """
    Polished in place and brand new, so without a crack or a stain. What tells it from plastic are soft clouds in its gloss, the
    fine arcs of the power trowel, and slabs that were finished on different days. Dull spots are also a little paler.
    """
    made = bpy.data.materials.new("floor")
    made.use_nodes = True
    tree = made.node_tree
    main = tree.nodes["Principled BSDF"]
    link = tree.links.new

    def node(kind, **inputs):
        item = tree.nodes.new(kind)
        for name, value in inputs.items():
            item.inputs[name.replace("_", " ")].default_value = value
        return item

    def sums(kind, *values, clamp=False):
        item = tree.nodes.new("ShaderNodeMath")
        item.operation, item.use_clamp = kind, clamp
        for slot, value in enumerate(values):
            if isinstance(value, (int, float)):
                item.inputs[slot].default_value = value
            else:
                link(value, item.inputs[slot])
        return item.outputs[0]

    def spread(value, low, high):
        """From low to high onto 0 to 1."""
        return sums("MULTIPLY", sums("SUBTRACT", value, low), 1 / (high - low), clamp=True)

    where = node("ShaderNodeTexCoord").outputs["Object"]
    # Every slab between the saw cuts was finished by itself, so the pattern starts anew at each of them.
    move = node("ShaderNodeVectorMath")
    move.inputs[1].default_value = (1.0, 1.5, 0)
    link(where, move.inputs[0])
    snap = node("ShaderNodeVectorMath")
    snap.operation = "SNAP"
    snap.inputs[1].default_value = (4.8, 6.0, 1)
    link(move.outputs[0], snap.inputs[0])
    slab = node("ShaderNodeTexWhiteNoise")
    slab.noise_dimensions = "2D"
    link(snap.outputs[0], slab.inputs["Vector"])
    shift = node("ShaderNodeVectorMath")
    shift.operation = "MULTIPLY_ADD"
    shift.inputs[1].default_value = (7, 7, 0)
    link(slab.outputs["Color"], shift.inputs[0])
    link(where, shift.inputs[2])
    own = shift.outputs[0]

    clouds = node("ShaderNodeTexNoise", Scale=0.75, Detail=7.0, Roughness=0.62, Distortion=0.4)
    link(own, clouds.inputs["Vector"])
    # The machine walks backwards in overlapping rings about a metre wide.
    rings = node("ShaderNodeTexVoronoi", Scale=0.62, Randomness=0.85)
    link(own, rings.inputs["Vector"])
    blades = sums("MULTIPLY", rings.outputs["Distance"], 95.0)
    ripple = node("ShaderNodeTexNoise", Scale=1.0, Detail=3.0, Roughness=0.7)
    ripple.noise_dimensions = "1D"
    link(blades, ripple.inputs["W"])

    grain = node("ShaderNodeTexNoise", Scale=34.0, Detail=6.0, Roughness=0.72)
    link(own, grain.inputs["Vector"])

    wear = sums("MULTIPLY", spread(clouds.outputs["Fac"], 0.34, 0.70), 0.50)
    wear = sums("MULTIPLY_ADD", spread(ripple.outputs["Fac"], 0.30, 0.72), 0.24, wear)
    wear = sums("MULTIPLY_ADD", spread(grain.outputs["Fac"], 0.32, 0.70), 0.18, wear)
    wear = sums("MULTIPLY_ADD", slab.outputs["Value"], 0.14, sums("SUBTRACT", wear, 0.10), clamp=True)
    link(sums("MULTIPLY_ADD", sums("POWER", wear, 1.6), 0.30, 0.026), main.inputs["Roughness"])

    tone = node("ShaderNodeMix")
    tone.data_type = "RGBA"
    tone.inputs[6].default_value = (0.022, 0.0225, 0.0235, 1)
    tone.inputs[7].default_value = (0.115, 0.1165, 0.119, 1)
    link(wear, tone.inputs[0])
    link(tone.outputs[2], main.inputs["Base Color"])

    waves = node("ShaderNodeTexNoise", Scale=0.8, Detail=2.0, Roughness=0.4)
    link(own, waves.inputs["Vector"])
    level = node("ShaderNodeBump", Strength=1.0, Distance=0.0035)
    link(waves.outputs["Fac"], level.inputs["Height"])
    arcs = node("ShaderNodeBump", Strength=0.6, Distance=0.0003)
    link(ripple.outputs["Fac"], arcs.inputs["Height"])
    link(level.outputs["Normal"], arcs.inputs["Normal"])
    link(arcs.outputs["Normal"], main.inputs["Normal"])
    return made


floor = concrete()
steel = material("steel", (0.40, 0.41, 0.43), 0.42)
purlin = material("purlin", (0.20, 0.21, 0.23), 0.5)
deck = material("deck", (0.050, 0.053, 0.060), 0.45)
wall = material("wall", (0.070, 0.075, 0.085), 0.55)
seam = material("seam", (0.02, 0.021, 0.024), 0.7)
door = material("door", (0.115, 0.12, 0.13), 0.38)
frame = material("frame", (0.30, 0.31, 0.33), 0.45)
guard = material("guard", (0.45, 0.455, 0.465), 0.35)
rubber = material("rubber", (0.012, 0.012, 0.013), 0.6)
line = material("line", (0.52, 0.525, 0.53), 0.38)
cut = material("cut", (0.006, 0.006, 0.007), 0.75)
pipe = material("pipe", (0.26, 0.27, 0.29), 0.4, 0.4)
tray = material("tray", (0.32, 0.33, 0.35), 0.5)
night = material("night", (0.30, 0.42, 0.72), glow=0.05)

cube = bpy.data.meshes.new("cube")
cube.from_pydata([(x, y, z) for x in (-0.5, 0.5) for y in (-0.5, 0.5) for z in (-0.5, 0.5)], [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
tube = bpy.data.meshes.new("tube")
ring = [(0.5 * math.cos(2 * math.pi * i / 20), 0.5 * math.sin(2 * math.pi * i / 20)) for i in range(20)]
tube.from_pydata([(x, y, z) for z in (-0.5, 0.5) for x, y in ring], [], [(i, (i + 1) % 20, 20 + (i + 1) % 20, 20 + i) for i in range(20)] + [tuple(range(19, -1, -1)), tuple(range(20, 40))])
tube.polygons.foreach_set("use_smooth", [True] * 20 + [False] * 2)
shapes = {}


def place(mesh, look, matrix):
    key = (mesh.name, look.name)
    if key not in shapes:
        shapes[key] = mesh.copy()
        shapes[key].materials.append(look)
    item = bpy.data.objects.new(look.name, shapes[key])
    item.matrix_world = matrix
    scene.collection.objects.link(item)
    return item


def box(look, x, y, z, w, d, h, soft=0.0):
    item = place(cube, look, Matrix.Translation((x, y, z)) @ Matrix.Diagonal((w, d, h, 1)))
    if soft:
        # A rolled or folded edge catches the light. The bevel needs a mesh in its own size.
        item.data = item.data.copy()
        item.data.transform(Matrix.Diagonal((w, d, h, 1)))
        item.matrix_world = Matrix.Translation((x, y, z))
        edge = item.modifiers.new("edge", "BEVEL")
        edge.width, edge.segments = soft, 3
    return item


def bar(look, a, b, thick, mesh=tube):
    a, b = Vector(a), Vector(b)
    way = b - a
    return place(mesh, look, Matrix.Translation((a + b) / 2) @ way.to_track_quat("Z", "Y").to_matrix().to_4x4() @ Matrix.Diagonal((thick, thick, way.length, 1)))


MIDDLE = (LEFT + RIGHT) / 2
HALF = (RIGHT - LEFT) / 2


def roof(x):
    return RIDGE - (RIDGE - EAVES) * abs(x - MIDDLE) / HALF


# The floor, its saw cuts and the lines of a walkway that leads to the door.
box(floor, MIDDLE, FAR / 2 - 4, -0.1, RIGHT - LEFT, FAR + 12, 0.2)
for x in (-1.0, 3.8, 8.6, 13.4, 18.2, 23.0):
    box(cut, x, FAR / 2 - 4, 0.0004, 0.006, FAR + 12, 0.0008)
for k in range(-1, BAYS + 1):
    box(cut, MIDDLE, k * BAY + 4.5, 0.0004, RIGHT - LEFT, 0.006, 0.0008)
for x in (3.05, 4.55):
    box(line, x, FAR / 2 - 2, 0.0006, 0.10, FAR + 4, 0.0010)

# Roof: folded sheets on purlins, carried by lattice trusses in every bay.
for side in (-1, 1):
    points, faces = [], []
    n = int((FAR + 6) / 0.07)
    for i in range(n + 1):
        y = -5 + i * 0.07
        fold = 0.05 if i % 4 < 2 else 0.0
        for x in (MIDDLE, MIDDLE + HALF * side):
            points.append((x, y, roof(x) + fold))
    for i in range(n):
        faces.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    mesh = bpy.data.meshes.new("sheet")
    mesh.from_pydata(points, [], faces)
    mesh.materials.append(deck)
    scene.collection.objects.link(bpy.data.objects.new("sheet", mesh))
x = LEFT + 0.6
while x < RIGHT:
    bar(purlin, (x, -5, roof(x) - 0.10), (x, FAR, roof(x) - 0.10), 0.12, cube)
    x += 1.8
for k in range(BAYS + 1):
    y = k * BAY + 1.5
    low = 7.75
    for off in (-0.07, 0.07):
        bar(steel, (LEFT, y + off, low), (RIGHT, y + off, low), 0.08, cube)
    for side in (-1, 1):
        bar(steel, (MIDDLE, y, roof(MIDDLE) - 0.24), (MIDDLE + HALF * side, y, roof(RIGHT) - 0.24), 0.13, cube)
    x, up = LEFT + 0.2, True
    while x < RIGHT - 0.9:
        a = (x, y, (roof(x) - 0.26) if up else low)
        b = (x + 0.9, y, low if up else (roof(x + 0.9) - 0.26))
        bar(steel, a, b, 0.055)
        x, up = x + 0.9, not up
    # Columns of rolled steel on their plates, bolted down, with a guard around the ones that stand in the way.
    for x in COLUMNS:
        for off in (-0.142, 0.142):
            box(steel, x + off, y, 3.9, 0.018, 0.30, 7.8, 0.003)
        box(steel, x, y, 3.9, 0.27, 0.011, 7.8)
        box(steel, x, y, 0.016, 0.50, 0.50, 0.032, 0.004)
        for sx in (-0.19, 0.19):
            for sy in (-0.19, 0.19):
                bar(frame, (x + sx, y + sy, 0.03), (x + sx, y + sy, 0.085), 0.030)
        if x == COLUMNS[1]:
            for sx in (-0.42, 0.42):
                for sy in (-0.42, 0.42):
                    bar(guard, (x + sx, y + sy, 0.0), (x + sx, y + sy, 0.62), 0.115)
                    box(guard, x + sx, y + sy, 0.007, 0.21, 0.21, 0.014, 0.002)
            for sy in (-0.42, 0.42):
                bar(guard, (x - 0.42, y + sy, 0.55), (x + 0.42, y + sy, 0.55), 0.075)
                bar(guard, (x - 0.42, y + sy, 0.27), (x + 0.42, y + sy, 0.27), 0.075)
            for sx in (-0.42, 0.42):
                bar(guard, (x + sx, y - 0.42, 0.55), (x + sx, y + 0.42, 0.55), 0.075)
                bar(guard, (x + sx, y - 0.42, 0.27), (x + sx, y + 0.42, 0.27), 0.075)

# Sprinklers and services.
for x in (-1.0, 3.8, 8.6, 13.4, 18.2, 23.0):
    bar(pipe, (x, -5, 7.55), (x, FAR, 7.55), 0.055)
    y = -2.0
    while y < FAR:
        bar(pipe, (x, y, 7.55), (x, y, 7.43), 0.022)
        y += 3.0
bar(pipe, (LEFT + 1.4, -5, 7.0), (LEFT + 1.4, FAR, 7.0), 0.42)
bar(pipe, (LEFT + 2.1, -5, 7.2), (LEFT + 2.1, FAR, 7.2), 0.16)

# Walls of sandwich panels. At the far end the dock doors, all closed but for the glimmer in their windows.
box(wall, MIDDLE, FAR + 0.1, 5, RIGHT - LEFT, 0.2, 10)
for x in (LEFT - 0.1, RIGHT + 0.1):
    box(wall, x, FAR / 2 - 4, 5, 0.2, FAR + 12, 10)
box(wall, MIDDLE, -8, 5, RIGHT - LEFT, 0.2, 10)
for i in range(1, 9):
    for x in (LEFT + 0.004, RIGHT - 0.004):
        box(seam, x, FAR / 2 - 4, i * 1.1, 0.012, FAR + 12, 0.014)
    box(seam, MIDDLE, FAR - 0.004, i * 1.1, RIGHT - LEFT, 0.012, 0.014)
for k in range(6):
    x = -1.4 + k * 5.2
    if not LEFT + 1.6 < x < RIGHT - 1.6:
        continue
    for side in (-1, 1):
        box(frame, x + side * 1.5, FAR - 0.06, 2.05, 0.13, 0.12, 4.1, 0.004)
    box(frame, x, FAR - 0.06, 4.13, 3.13, 0.12, 0.14, 0.004)
    for i in range(8):
        box(door, x, FAR - 0.03, 0.26 + i * 0.505, 2.86, 0.05, 0.49, 0.008)
    for i in (-1, 0, 1):
        box(night, x + i * 0.86, FAR - 0.058, 2.28, 0.58, 0.012, 0.24)
    for side in (-1, 1):
        box(rubber, x + side * 1.05, FAR - 0.28, 0.62, 0.28, 0.14, 0.5, 0.01)

# The lamps: two long lights to a bay in every row, hung under the trusses on wires.
random.seed(4)
for index in range(len(GROUPS)):
    layer.lightgroups.add(name=f"lamps{index}")
layer.lightgroups.add(name="night")
for index, bays in enumerate(GROUPS):
    look = material(f"lamp{index}", (1.0, 0.985, 0.965), glow=0)
    main = look.node_tree.nodes["Principled BSDF"]
    main.inputs["Emission Color"].default_value = (1.0, 0.985, 0.965, 1)
    main.inputs["Emission Strength"].default_value = 34
    for bay in bays:
        for x in ROWS:
            for part in (2.9, 5.8):
                y = bay * BAY + part
                box(tray, x, y, HANG + 0.055, 0.17, 1.62, 0.07, 0.006)
                item = box(look, x, y, HANG + 0.012, 0.13, 1.54, 0.024)
                item.lightgroup = f"lamps{index}"
                for off in (-0.6, 0.6):
                    bar(tray, (x, y + off, HANG + 0.09), (x, y + off, roof(x) - 0.1), 0.006)

world = bpy.data.worlds.new("night")
scene.world = world
world.use_nodes = True
# What is left when all lamps are off: a trace of blue from the emergency lights, only enough for shapes.
for x, y in ((3, 9), (14, 21), (3, 33), (14, 45)):
    lamp = bpy.data.lights.new("trace", "AREA")
    lamp.shape, lamp.size, lamp.size_y, lamp.energy, lamp.color = "RECTANGLE", 5, 0.5, 26, (0.42, 0.58, 1.0)
    item = bpy.data.objects.new("trace", lamp)
    item.location = (x, y, 7.2)
    item.lightgroup = "night"
    item.visible_camera = item.visible_glossy = False
    scene.collection.objects.link(item)
for item in scene.collection.objects:
    if item.name.startswith("night"):
        item.lightgroup = "night"


def shoot(shot, size, samples):
    """Puts up the camera and sets Cycles up, on the graphics card where there is one."""
    lens = bpy.data.cameras.new("eye")
    lens.sensor_fit = "HORIZONTAL"
    lens.lens = shot["lens"]
    lens.shift_x, lens.shift_y = shot["shift"]
    eye = bpy.data.objects.new("eye", lens)
    eye.location = shot["eye"]
    eye.rotation_euler = (math.pi / 2, 0, shot["turn"])
    scene.collection.objects.link(eye)
    scene.camera = eye

    render = scene.render
    render.engine = "CYCLES"
    render.resolution_x, render.resolution_y = (round(v * size) for v in shot["size"])
    render.resolution_percentage = 100
    cycles = scene.cycles
    cycles.samples = samples
    cycles.use_adaptive_sampling = False
    cycles.use_denoising = False
    cycles.max_bounces, cycles.diffuse_bounces, cycles.glossy_bounces = 7, 4, 5
    cycles.sample_clamp_indirect = 8
    cycles.caustics_reflective = False
    cycles.device = "CPU"
    for kind in ("OPTIX", "CUDA", "HIP", "METAL"):
        try:
            cards = bpy.context.preferences.addons["cycles"].preferences
            cards.compute_device_type = kind
            cards.get_devices()
            if any(device.type == kind for device in cards.devices):
                for device in cards.devices:
                    device.use = device.type == kind
                cycles.device = "GPU"
                break
        except TypeError:
            continue
    return eye


def main():
    frame, out, size, samples = sys.argv[1], Path(sys.argv[2]).resolve(), float(sys.argv[3]), int(sys.argv[4])
    shoot(FRAMES[frame], size, samples)
    render = scene.render
    if len(sys.argv) > 6:
        render.use_border = render.use_crop_to_border = True
        render.border_min_y, render.border_max_y = float(sys.argv[5]), float(sys.argv[6])
        render.border_min_x, render.border_max_x = 0.60, 0.95
    layer.cycles.denoising_store_passes = True
    image = render.image_settings
    if hasattr(image, "media_type"):
        image.media_type = "MULTI_LAYER_IMAGE"
    image.file_format = "OPEN_EXR_MULTILAYER"
    image.color_depth = "16"
    image.exr_codec = "ZIP"
    out.mkdir(parents=True, exist_ok=True)
    render.filepath = str(out / "hall.exr")
    bpy.ops.render.render(write_still=True)
    print("written", render.filepath, scene.cycles.device)


if __name__ == "__main__":
    main()
