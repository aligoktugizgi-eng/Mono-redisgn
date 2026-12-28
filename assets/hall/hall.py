"""
The hall that every glossy floor mirrors: roof, trusses, racks and dock doors, path-traced once and looked up by the shader.

The camera stands where the floor model stands and sees the part of the hall that a mirror lying flat can show: straight ahead,
from a little below the horizon to straight up. The long lights themselves are left out. `studio.ts` works them out exactly, so
they stay sharp at any distance and can be switched. Everything here is in metres and lies where `studio.ts` expects it.

    pip install bpy pillow numpy scipy
    python hall.py ../../public/textures/hall 28 64      # picture, pixels per degree, samples
"""
import math
import sys
from pathlib import Path

import bpy
import addon_utils
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image
from scipy.ndimage import map_coordinates

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "hall").resolve()
FINE = float(sys.argv[2]) if len(sys.argv) > 2 else 28
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 64

# As in studio.ts: x across, y up, z towards the camera. The lights run away from it.
FIRST, STEP, LAMPS = -4.9, 3.1, 5.4
END, SIDE, EAVES, RIDGE = 21.0, 17.0, 7.6, 8.9
# What the picture covers, in degrees: to either side of straight ahead, and from below the horizon to the zenith.
ACROSS, LOW, HIGH = 40, -4, 90

bpy.ops.wm.read_factory_settings(use_empty=True)
addon_utils.enable("cycles")
scene = bpy.context.scene


def at(x, y, z):
    return Vector((x, -z, y))


def material(name, colour, rough=0.6, metal=0.0, glow=0.0, bump=None):
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    main = made.node_tree.nodes["Principled BSDF"]
    main.inputs["Base Color"].default_value = (*colour, 1)
    main.inputs["Roughness"].default_value = rough
    main.inputs["Metallic"].default_value = metal
    if glow:
        main.inputs["Emission Color"].default_value = (*colour, 1)
        main.inputs["Emission Strength"].default_value = glow
    if bump:
        tree = made.node_tree
        noise = tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = bump[0]
        noise.inputs["Detail"].default_value = 6
        node = tree.nodes.new("ShaderNodeBump")
        node.inputs["Strength"].default_value = bump[1]
        node.inputs["Distance"].default_value = 0.02
        tree.links.new(noise.outputs["Fac"], node.inputs["Height"])
        tree.links.new(node.outputs["Normal"], main.inputs["Normal"])
        mix = tree.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.inputs[6].default_value = (*(c * 0.7 for c in colour), 1)
        mix.inputs[7].default_value = (*(min(c * 1.25, 1) for c in colour), 1)
        tree.links.new(noise.outputs["Fac"], mix.inputs[0])
        tree.links.new(mix.outputs[2], main.inputs["Base Color"])
    return made


steel = material("steel", (0.62, 0.64, 0.67), 0.45)
purlin = material("purlin", (0.24, 0.25, 0.27), 0.5)
deck = material("deck", (0.055, 0.058, 0.064), 0.42)
wall = material("wall", (0.075, 0.08, 0.09), 0.7)
rack = material("rack", (0.045, 0.06, 0.10), 0.45, 0.2)
beam = material("beam", (0.16, 0.17, 0.19), 0.45, 0.2)
board = material("board", (0.12, 0.115, 0.105), 0.85, bump=(9, 0.4))
wrap = material("wrap", (0.26, 0.28, 0.31), 0.28, bump=(5, 0.9))
dark = material("dark", (0.05, 0.055, 0.065), 0.7)
ground = material("ground", (0.045, 0.048, 0.055), 0.14)
pipe = material("pipe", (0.32, 0.33, 0.35), 0.35, 0.5)
white = material("white", (0.62, 0.63, 0.64), 0.6)

cube = bpy.data.meshes.new("cube")
cube.from_pydata([(x, y, z) for x in (-0.5, 0.5) for y in (-0.5, 0.5) for z in (-0.5, 0.5)], [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
tube = bpy.data.meshes.new("tube")
ring = [(0.5 * math.cos(2 * math.pi * i / 14), 0.5 * math.sin(2 * math.pi * i / 14)) for i in range(14)]
tube.from_pydata([(x, y, z) for z in (-0.5, 0.5) for x, y in ring], [], [(i, (i + 1) % 14, 14 + (i + 1) % 14, 14 + i) for i in range(14)])
shapes = {}


def shape(mesh, look):
    key = (mesh.name, look.name)
    if key not in shapes:
        shapes[key] = mesh.copy()
        shapes[key].materials.append(look)
    return shapes[key]


def place(mesh, look, matrix):
    item = bpy.data.objects.new(look.name, shape(mesh, look))
    item.matrix_world = matrix
    scene.collection.objects.link(item)
    return item


def box(look, x, y, z, w, h, d, turn=0.0):
    return place(cube, look, Matrix.Translation(at(x, y, z)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Diagonal((w, d, h, 1)))


def bar(look, a, b, thick, mesh=tube):
    """A tube or a square bar from one point to another."""
    a, b = at(*a), at(*b)
    way = b - a
    turn = way.to_track_quat("Z", "Y").to_matrix().to_4x4()
    return place(mesh, look, Matrix.Translation((a + b) / 2) @ turn @ Matrix.Diagonal((thick, thick, way.length, 1)))


def roof(x):
    return RIDGE - (RIDGE - EAVES) * abs(x) / SIDE


# Roof: trapezoid sheets on purlins, carried by lattice trusses.
depth = END + 3
rows = int(SIDE / 0.30)
for side in (-1, 1):
    points, faces = [], []
    n = int(depth * 2 / 0.075)
    for i in range(n + 1):
        z = -END - 0.4 + i * 0.075
        fold = 0.045 if i % 4 < 2 else -0.0
        for x in (0, SIDE * side):
            points.append(at(x, roof(x) + fold, z))
    for i in range(n):
        faces.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    mesh = bpy.data.meshes.new("sheet")
    mesh.from_pydata(points, [], faces)
    mesh.materials.append(deck)
    scene.collection.objects.link(bpy.data.objects.new("sheet", mesh))
    x = 0.6
    while x < SIDE:
        bar(purlin, (x * side, roof(x) - 0.09, -END), (x * side, roof(x) - 0.09, 3), 0.11, cube)
        x += 1.62
z = -END + 1.2
while z < 3:
    low = 6.35
    for off in (-0.09, 0.09):
        bar(steel, (-SIDE, low, z + off), (SIDE, low, z + off), 0.09, cube)
    for side in (-1, 1):
        bar(steel, (0, roof(0) - 0.24, z), (SIDE * side, roof(SIDE) - 0.24, z), 0.13, cube)
        x, up = 0.0, True
        while x < SIDE - 0.1:
            nx = x + 1.075
            a = (x * side, (roof(x) - 0.26) if up else low, z)
            b = (nx * side, low if up else (roof(nx) - 0.26), z)
            bar(steel, a, b, 0.062)
            x, up = nx, not up
        # Columns, with a foot plate and a knee.
        for column in (8.0, SIDE - 0.2):
            box(steel, column * side, 3.2, z, 0.22, 6.4, 0.24)
            box(steel, column * side - 0.12 * side, 3.2, z, 0.015, 6.4, 0.30)
            box(steel, column * side + 0.12 * side, 3.2, z, 0.015, 6.4, 0.30)
    z += 5.2

# Sprinklers, a cable tray over each row of lights, wires that carry them.
for k in range(-2, 7):
    x = FIRST + k * STEP + STEP / 2
    bar(pipe, (x, 6.2, -END), (x, 6.2, 3), 0.06)
    z = -END + 1
    while z < 3:
        bar(pipe, (x, 6.2, z), (x, 6.08, z), 0.022)
        z += 2.6
for k in range(4):
    x = FIRST + k * STEP
    box(beam, x, LAMPS + 0.10, -END / 2 + 1.5, 0.10, 0.06, END + 3)
    box(white, x, LAMPS + 0.055, -END / 2 + 1.5, 0.25, 0.03, END + 3)
    z = -END + 0.8
    while z < 3:
        bar(dark, (x, LAMPS + 0.1, z), (x, 6.35, z), 0.012)
        z += 2.6
bar(pipe, (-SIDE, 6.05, -9.3), (SIDE, 6.05, -9.3), 0.13)
bar(pipe, (-7.2, 6.05, -END), (-7.2, 6.05, 3), 0.40)

# The far wall: panels, dock doors that let some daylight in, a band of glass under the roof.
box(wall, 0, 4.6, -END - 0.1, SIDE * 2, 9.4, 0.12)
x = -SIDE
while x < SIDE:
    box(dark, x, 4.6, -END - 0.03, 0.02, 9.4, 0.02)
    x += 1.1
day = material("day", (0.72, 0.84, 1.0), glow=2.6)
dusk = material("dusk", (0.45, 0.58, 0.80), glow=0.55)
for k in range(-5, 6):
    x = FIRST + STEP / 2 + (k + 1) * STEP
    open_ = {-3: 0.95, -1: 1.0, 0: 0.30, 2: 1.0, 4: 0.6}.get(k, 0.0)
    for side in (-1, 1):
        box(white, x + side * 1.02, 1.9, -END + 0.02, 0.10, 3.8, 0.10)
    box(white, x, 3.85, -END + 0.02, 2.14, 0.12, 0.10)
    if open_:
        box(day, x, 1.85 * open_, -END + 0.0, 1.9, 3.7 * open_, 0.02)
    if open_ < 1:
        tall = 3.7 * (1 - open_)
        for i in range(max(1, round(tall / 0.5))):
            h = tall / max(1, round(tall / 0.5))
            box(beam, x, 3.7 - (i + 0.5) * h, -END + 0.03, 1.9, h - 0.02, 0.04)
        box(dusk, x, 3.7 * open_ + min(1.6, tall * 0.6), -END + 0.055, 1.2, 0.26, 0.01)
box(dusk, 0, 6.95, -END + 0.0, SIDE * 1.6, 0.55, 0.02)
x = -SIDE * 0.8
while x < SIDE * 0.8:
    box(steel, x, 6.95, -END + 0.03, 0.06, 0.6, 0.05)
    x += 1.55

# Racks to both sides, and pallets on them.
import random

random.seed(7)
for side in (-1, 1):
    for near in (6.7, 9.9, 13.2):
        for i in range(8):
            z0 = -END + 2.4 + i * 2.75
            if z0 > 1:
                break
            for off in (0, 1.05):
                box(rack, side * (near + off), 2.75, z0, 0.09, 5.5, 0.09)
            for level in (0.0, 1.55, 3.05, 4.5):
                for off in (0, 1.05):
                    if level:
                        box(beam, side * (near + off), level, z0 + 1.375, 0.05, 0.12, 2.66)
                for k in range(3):
                    if random.random() < 0.13:
                        continue
                    tall = random.uniform(0.75, 1.22) if level < 4 else random.uniform(0.6, 1.0)
                    look = wrap if random.random() < 0.42 else board
                    box(board, side * (near + 0.52), level + 0.12, z0 + 0.46 + k * 0.90, 1.1, 0.13, 0.80)
                    box(look, side * (near + 0.52), level + 0.2 + tall / 2, z0 + 0.46 + k * 0.90, 1.05, tall, 0.76, random.uniform(-0.03, 0.03))
for side in (-1, 1):
    box(wall, side * (SIDE + 0.05), 4, -END / 2 + 1.5, 0.1, 9, END + 4)
box(ground, 0, -0.05, -END / 2 + 4, SIDE * 2, 0.1, END + 12)
box(wall, 0, 4.5, 6, SIDE * 2, 9.4, 0.1)

# The light: long tubes as in studio.ts. The camera does not see them, everything else does.
for k in range(4):
    lamp = bpy.data.lights.new("row", "AREA")
    lamp.shape, lamp.size, lamp.size_y, lamp.energy = "RECTANGLE", 0.12, END + 2, 900
    lamp.color = (1.0, 0.975, 0.94)
    item = bpy.data.objects.new("row", lamp)
    item.location = at(FIRST + k * STEP, LAMPS, -END / 2 + 1)
    scene.collection.objects.link(item)
    item.visible_camera = False
    # A little of it goes up, past the edges of the tray.
    glow = bpy.data.lights.new("up", "AREA")
    glow.shape, glow.size, glow.size_y, glow.energy = "RECTANGLE", 0.3, END + 2, 150
    glow.color = lamp.color
    item = bpy.data.objects.new("up", glow)
    item.location = at(FIRST + k * STEP, LAMPS + 0.16, -END / 2 + 1)
    item.rotation_euler = (math.pi, 0, 0)
    scene.collection.objects.link(item)
    item.visible_camera = False
world = bpy.data.worlds.new("night")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.4, 0.55, 0.9, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.004

lens = bpy.data.cameras.new("eye")
lens.type = "PANO"
lens.panorama_type = "EQUIRECTANGULAR"
lens.longitude_min, lens.longitude_max = math.radians(-ACROSS), math.radians(ACROSS)
lens.latitude_min, lens.latitude_max = math.radians(LOW), math.radians(HIGH)
eye = bpy.data.objects.new("eye", lens)
eye.location = at(0, 1.1, 0)
eye.rotation_euler = (math.pi / 2, 0, 0)
scene.collection.objects.link(eye)
scene.camera = eye

render = scene.render
render.engine = "CYCLES"
render.resolution_x = round(FINE * 2 * ACROSS)
render.resolution_y = round(FINE * (HIGH - LOW))
render.resolution_percentage = 100
cycles = scene.cycles
cycles.samples = SAMPLES
cycles.use_denoising = True
cycles.max_bounces, cycles.diffuse_bounces, cycles.glossy_bounces = 6, 4, 3
cycles.sample_clamp_indirect = 6
for kind in ("OPTIX", "CUDA", "HIP", "METAL"):
    try:
        cards = bpy.context.preferences.addons["cycles"].preferences
        cards.compute_device_type = kind
        cards.get_devices()
        for device in cards.devices:
            device.use = device.type == kind
        if any(device.use for device in cards.devices):
            cycles.device = "GPU"
            break
    except (TypeError, KeyError):
        pass
scene.view_settings.view_transform = "Raw"
render.image_settings.file_format = "OPEN_EXR"
render.image_settings.color_depth = "16"
render.filepath = str(OUT.with_suffix(".exr"))
bpy.ops.render.render(write_still=True)

# For the page: more rows near the horizon, where mirrors mostly look, and less of them overhead. The shader counts back the same way.
image = bpy.data.images.load(render.filepath)
wide, tall = image.size
light = np.empty(wide * tall * 4, np.float32)
image.pixels.foreach_get(light)
light = light.reshape(tall, wide, 4)[:, :, :3]
grey = light @ np.array([0.2126, 0.7152, 0.0722], np.float32)
light = grey[..., None] + (light - grey[..., None]) * 0.5
for end, size in (("", (2048, 1536)), ("-sm", (1024, 768))):
    w = 1 - (np.arange(size[1]) + 0.5) / size[1]
    rows = (w + w * w) / 2 * tall - 0.5
    columns = (np.arange(size[0]) + 0.5) / size[0] * wide - 0.5
    at = np.meshgrid(rows, columns, indexing="ij")
    made = np.stack([map_coordinates(light[..., c], at, order=1, mode="nearest") for c in range(3)], -1)
    # Light up to 3 fits, in the steps of sRGB.
    made = np.clip(made / 3, 0, 1)
    made = np.where(made <= 0.0031308, 12.92 * made, 1.055 * np.maximum(made, 1e-9) ** (1 / 2.4) - 0.055)
    Image.fromarray((made * 255 + 0.5).astype(np.uint8)).save(f"{OUT}{end}.webp", quality=88, method=6)
print("done", wide, tall, cycles.device)
