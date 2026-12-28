"""Puts the stretch of aisle together, repeats it on both sides and lights it. `python scene.py look out.png 960 32 [x y z tilt turn]`."""
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy
import addon_utils  # only there once bpy is
import numpy as np
from mathutils import Matrix, Vector

import kit
import parts
from parts import BAY, BAYS, LAMP, LEVELS, LONG

START = -1.5  # where the first post stands

# What stands where, bay by bay, seen from the aisle. A plus means wrapped in film.
PLAN = [
    [["cartons+", "sacks", "blackfilm"], ["white", "pails+", "cartons"], ["drums", "cartons+", "pallets"], ["cartons", "whitefilm", "sacks+"]],
    [["cartons", "cartons+", "bin"], ["whitefilm", "cartons", "rolls"], ["sacks+", "white+", "cartons"], ["blackfilm", "cartons+", "pails"]],
    [["whitefilm", "cartons", "cartons+"], ["cartons", "blackfilm", "white+"], ["bin", "cartons", "none"], ["cartons+", "sacks+", "cartons"]],
    [["cartons", "white+", "cartons+"], ["bin", "cartons+", "cartons"], ["blackfilm", "cartons", "whitefilm"], ["cartons", "none", "cartons+"]],
    [["cartons+", "cartons", "whitefilm"], ["cartons", "white", "blackfilm"], ["cartons+", "bin", "cartons"], ["whitefilm", "cartons", "cartons+"]],
    [["cartons", "blackfilm", "cartons+"], ["white+", "cartons", "none"], ["cartons", "whitefilm", "cartons+"], ["bin", "cartons+", "cartons"]],
    [["cartons+", "cartons", "bin"], ["cartons", "none", "whitefilm"], ["cartons+", "cartons", "blackfilm"], ["cartons", "white+", "cartons"]],
]


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon_utils.enable("cycles"); addon_utils.enable("io_scene_gltf2")


def aisle(seed=5):
    """The stretch as a mesh in full detail, and its patches."""
    bag, bag_skin = kit.load("cement_bag"); drum, drum_skin = kit.load("barrel_03")
    skins = kit.materials(); kit.skins(skins, bag_skin, drum_skin)
    made = parts.Aisle(seed); made.sack, made.drum, made.guard = bag, drum, kit.cad("guard")
    made.rack()
    for level in range(LEVELS):
        for bay in range(BAYS):
            for slot in range(3):
                made.place(PLAN[level][bay][slot], bay, slot, level)
    made.roof()
    return made, skins


def put(name, data, matrix=None):
    made = bpy.data.objects.new(name, data)
    if matrix is not None: made.matrix_world = matrix
    bpy.context.scene.collection.objects.link(made)
    return made


def hall(mesh, film, skins, before=1, after=6, reach=(-999, 999)):
    """Both sides of the aisle. The far side is the same stretch, mirrored and moved on by half its length."""
    for k in range(-before, after + 1):
        for part, data in (("", mesh), ("film-", film)):
            put(f"{part}right{k}", data, Matrix.Translation((0, START + k * LONG, 0)))
            put(f"{part}left{k}", data, Matrix.Translation((0, START + (k - 0.5) * LONG, 0)) @ Matrix.Scale(-1, 4, (1, 0, 0)))
    # Back to back with each row stands the next one, lit from its own aisle. Only its rear shows, through the gaps.
    behind = 2 * (parts.FRONT + parts.DEPTH + 0.05)
    for k in range(-before, after + 1):
        put(f"behind-right{k}", mesh, Matrix.Translation((behind, START + (k - 0.25) * LONG, 0)) @ Matrix.Scale(-1, 4, (1, 0, 0)))
        put(f"behind-left{k}", mesh, Matrix.Translation((-behind, START + (k - 0.75) * LONG, 0)))
    low, high = START - (before + 1) * LONG, START + (after + 2) * LONG
    plain = kit.Mesh(1)
    plain.box((0, (low + high) / 2, -0.05), (14, high - low, 0.1), "ground", 0.0001)
    for x in (-7, 7): plain.box((x, (low + high) / 2, 7.4), (0.1, high - low, 15), "dark", 0.0001)
    put("room", plain.build("room", skins))
    # Lamps for narrow aisles: their light goes down in a beam, so that the upper levels do not burn out.
    data = bpy.data.lights.new("lamp", "AREA"); data.shape = "RECTANGLE"; data.size, data.size_y = 0.3, 4.2
    data.spread = math.radians(SPREAD); data.color = (0.89, 0.95, 1.0); data.energy = POWER
    for i in range(int((high - low) / 5.6)):
        y = low + 1.2 - START + i * 5.6
        if reach[0] < y < reach[1]:
            for x in (-behind, 0, behind): put("lamp", data, Matrix.Translation((x, y, LAMP)))


SPREAD, POWER = 130, 330


def card():
    """Turns the graphics card on, if there is one Blender can use. OptiX has its own cores for rays, so it comes first."""
    known = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "METAL"):
        try: known.compute_device_type = kind
        except TypeError: continue
        known.refresh_devices(); mine = [d for d in known.devices if d.type == kind]
        for d in known.devices: d.use = d.type == kind
        if mine: print("on", mine[0].name, flush=True); return "GPU"
    return "CPU"


def engine(samples, denoise=True):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"; c = scene.cycles; c.device = card()
    c.samples = samples; c.use_denoising = denoise; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.02
    c.max_bounces = 10; c.diffuse_bounces = 5; c.glossy_bounces = 4; c.transparent_max_bounces = 24; c.sample_clamp_indirect = 6
    c.caustics_reflective = c.caustics_refractive = False
    scene.render.use_persistent_data = True
    world = bpy.data.worlds.new("w"); scene.world = world; world.use_nodes = True; world.node_tree.nodes["Background"].inputs[1].default_value = 0
    return scene


def camera(x, y, z, tilt=0.0, turn=0.0, tan=0.46, shift=(0, 0), size=(960, 540)):
    """`tan`: half the height of the picture at a distance of one."""
    scene = bpy.context.scene; data = bpy.data.cameras.new("c"); made = put("c", data)
    data.sensor_fit = "VERTICAL"; data.sensor_height = 24; data.lens = 12 / tan; data.clip_start = 0.02
    data.shift_x, data.shift_y = shift
    made.location = (x, y, z); made.rotation_euler = (math.pi / 2 + tilt, 0, turn); scene.camera = made
    scene.render.resolution_x, scene.render.resolution_y = size
    return made


def picture(path, light=2 ** 0.7):
    """Renders and shows it with the film response of the website."""
    scene = bpy.context.scene; scene.render.image_settings.file_format = "OPEN_EXR"; scene.render.image_settings.color_depth = "16"
    raw = str(Path(path).with_suffix(".exr")); scene.render.filepath = raw; bpy.ops.render.render(write_still=True)
    show(raw, path, light)


def show(raw, path, light=2 ** 0.7):
    from PIL import Image
    image = bpy.data.images.load(raw, check_existing=False); w, h = image.size
    data = np.empty(w * h * 4, np.float32); image.pixels.foreach_get(data); c = data.reshape(h, w, 4)[::-1, :, :3] * light
    # The curve of CustomToneMapping in lens.ts is close to this one.
    c = np.clip((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0, 1)
    c = np.where(c < 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-6), 1 / 2.4) - 0.055)
    Image.fromarray((c * 255 + 0.5).astype(np.uint8)).save(path)


if __name__ == "__main__":
    out, wide, samples = sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); more = [float(v) for v in sys.argv[5:]]
    fresh(); made, skins = aisle(); mesh = made.m.build("aisle", skins); print("faces", len(mesh.polygons), "patches", len(made.p.all))
    hall(mesh, made.f.build("film", skins), skins); engine(samples)
    x, y, z, tilt, turn = (more + [0, -2.2, 1.25, 0, 0][len(more):])[:5]; tan = more[5] if len(more) > 5 else 0.46
    camera(x, y, z, tilt, turn, tan, size=(wide, wide * 9 // 16)); picture(out)
