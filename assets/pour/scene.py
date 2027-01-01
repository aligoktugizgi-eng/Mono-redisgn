"""
The floor on the homepage that is coated while you scroll: the finished hall, seen from just above bare concrete.

The website draws the liquid itself. What it needs from here are the pictures that only a path tracer gets right:

    bare     the concrete, prepared for the coating, with its saw cuts
    mirror   the hall as a level coat of resin mirrors it, seen from under the floor
    light    how much light falls on the floor, without its stains
    floor    where floor is to be seen, and not what stands on it
    done     the coat itself, to compare the website with

    pip install "bpy>=5" numpy pillow
    python scene.py wide bare out 0.25 32                    # framing, picture, folder, size (1 is final), samples
    blender -b -P scene.py -- wide bare out 1 400            # in an installed Blender, which knows the graphics card

The hall comes from ../closing/hall.py. The concrete is "granular concrete" by Poly Haven (CC0), the same scan as under the epoxy
model. It is fetched the first time.
"""
import math
import runpy
import sys
from pathlib import Path
from urllib.request import Request, urlopen

import bpy

HERE = Path(__file__).resolve().parent
SCANS = HERE.parent / "floor" / "scans"
SCAN = "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/8k/granular_concrete/granular_concrete_%s_8k.jpg"
MAPS = {"paste": "diff", "pasteheight": "disp"}
# As in ../closing/hall.py. `sharp` is the distance that is in focus, in metres, and `stop` the opening of the lens. `mirror` is the
# size and shift of the mirrored picture, which reaches higher up, as a wavy surface mirrors more of the roof than a level one.
FRAMES = {
    "wide": dict(size=(3840, 1920), eye=(3.3, -1.2, 0.21), turn=0.06, lens=31, shift=(0.0, -0.055), sharp=0.9, stop=13, mirror=((3840, 2304), 0.27)),
    "tall": dict(size=(1500, 2400), eye=(3.3, -1.2, 0.25), turn=-0.03, lens=42, shift=(0.0, -0.16), sharp=0.9, stop=13, mirror=((1500, 2250), 0.70)),
}
# The coat: graphite, with the faint navy of the page. Linear.
COAT = (0.020, 0.0225, 0.027)
SLAB = (4.8, 6.0)


def scan_file(name):
    """The same names as in ../floor/textures.py."""
    file = SCANS / f"{name}.jpg"
    if not file.exists():
        SCANS.mkdir(exist_ok=True)
        file.write_bytes(urlopen(Request(SCAN % MAPS[name], headers={"User-Agent": "Mozilla/5.0"})).read())
    return str(file)


def nodes_of(name):
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    tree = made.node_tree
    return made, tree, tree.nodes["Principled BSDF"], tree.links.new


def bare():
    """Ground for the coating, which opens it: pale, dry and dull, with its sand and stones in sight. Two turns of the scan take turns, so nobody sees it begin again."""
    made, tree, main, link = nodes_of("bare")

    def node(kind, **values):
        item = tree.nodes.new(kind)
        for name, value in values.items():
            item.inputs[name.replace("_", " ")].default_value = value
        return item

    # In metres. The coordinates of the object would be stretched with the slab.
    where = node("ShaderNodeNewGeometry").outputs["Position"]

    def scan(file, turn, shift, size, data=True):
        lay = node("ShaderNodeMapping")
        lay.inputs["Rotation"].default_value = (0, 0, turn)
        lay.inputs["Location"].default_value = (*shift, 0)
        lay.inputs["Scale"].default_value = (1 / size, 1 / size, 1)
        link(where, lay.inputs["Vector"])
        picture = node("ShaderNodeTexImage")
        picture.image = bpy.data.images.load(scan_file(file), check_existing=True)
        if data:
            picture.image.colorspace_settings.name = "Non-Color"
        picture.interpolation = "Cubic"
        link(lay.outputs[0], picture.inputs["Vector"])
        return picture.outputs["Color"]

    def mix(share, a, b, kind="RGBA"):
        item = tree.nodes.new("ShaderNodeMix")
        item.data_type = kind
        at = (6, 7, 2) if kind == "RGBA" else (2, 3, 0)
        for slot, value in ((0, share), (at[0], a), (at[1], b)):
            if isinstance(value, (int, float, tuple)):
                item.inputs[slot].default_value = value
            else:
                link(value, item.inputs[slot])
        return item.outputs[at[2]]

    patches = node("ShaderNodeTexNoise", Scale=0.55, Detail=3.0, Roughness=0.5)
    link(where, patches.inputs["Vector"])
    sharper = node("ShaderNodeMapRange")
    sharper.inputs["From Min"].default_value, sharper.inputs["From Max"].default_value = 0.44, 0.56
    link(patches.outputs["Fac"], sharper.inputs["Value"])
    turns = ((0.0, (0.1, 0.35)), (1.87, (0.62, 0.2)))
    both = lambda file, data=True: mix(sharper.outputs[0], *(scan(file, turn, shift, 3.0, data) for turn, shift in turns))

    colour = both("paste", False)
    grey = node("ShaderNodeHueSaturation", Saturation=0.30, Value=1.25)
    link(colour, grey.inputs["Color"])
    # Where the grinder went over twice, and where dust has stayed.
    drift = node("ShaderNodeTexNoise", Scale=1.3, Detail=5.0, Roughness=0.6)
    link(where, drift.inputs["Vector"])
    share = node("ShaderNodeMapRange")
    for name, value in (("From Min", 0.35), ("From Max", 0.7), ("To Min", 0.78), ("To Max", 1.18)):
        share.inputs[name].default_value = value
    link(drift.outputs["Fac"], share.inputs["Value"])
    tone = node("ShaderNodeVectorMath")
    tone.operation = "SCALE"
    link(grey.outputs[0], tone.inputs[0])
    link(share.outputs[0], tone.inputs["Scale"])
    link(tone.outputs[0], main.inputs["Base Color"])
    main.inputs["Roughness"].default_value = 0.78
    main.inputs["Specular IOR Level"].default_value = 0.4

    stones = node("ShaderNodeBump", Strength=1.0, Distance=0.0042)
    link(both("pasteheight"), stones.inputs["Height"])
    fine = node("ShaderNodeTexNoise", Scale=420.0, Detail=4.0, Roughness=0.75)
    link(where, fine.inputs["Vector"])
    sand = node("ShaderNodeBump", Strength=0.6, Distance=0.0007)
    link(fine.outputs["Fac"], sand.inputs["Height"])
    link(stones.outputs[0], sand.inputs["Normal"])
    link(sand.outputs[0], main.inputs["Normal"])
    return made


def plain(name, colour, rough):
    made, _, main, _ = nodes_of(name)
    main.inputs["Base Color"].default_value = (*colour, 1)
    main.inputs["Roughness"].default_value = rough
    main.inputs["IOR"].default_value = 1.55
    return made


def main():
    given = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    frame, kind, out, size, samples = given[0], given[1], Path(given[2]).resolve(), float(given[3]), int(given[4])
    quick = len(given) > 5
    hall = runpy.run_path(str(HERE.parent / "closing" / "hall.py"))
    scene, layer, box = hall["scene"], hall["layer"], hall["box"]
    shot = dict(FRAMES[frame])

    for item in list(scene.collection.objects):
        if item.name.split(".")[0] in ("floor", "line", "cut"):
            bpy.data.objects.remove(item)
    left, right, far = hall["LEFT"], hall["RIGHT"], hall["FAR"]
    middle, wide, deep = (left + right) / 2, right - left, far + 12
    look = {"bare": bare, "mirror": bare, "floor": lambda: plain("bright", (0, 0, 0), 1.0), "light": lambda: plain("light", (0.5, 0.5, 0.5), 1.0), "done": lambda: plain("done", COAT, 0.035)}[kind]()
    ground = box(look, middle, far / 2 - 4, -0.1, wide, deep, 0.2)
    if kind == "light":
        look.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0
    if kind == "bare":
        joint = plain("joint", (0.035, 0.035, 0.037), 0.85)
        for k in range(-1, 5):
            box(joint, 3.92 + k * SLAB[0], far / 2 - 4, 0.0002, 0.008, deep, 0.0006)
        for k in range(-1, 10):
            box(joint, middle, k * SLAB[1] + 0.62, 0.0002, wide, 0.008, 0.0006)
    # Nothing shines in from outside, where the mirrored picture looks past the foot of the walls.
    scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (0, 0, 0, 1)
    if kind == "floor":
        black = plain("black", (0, 0, 0), 1.0)
        black.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0
        for mesh in {item.data for item in scene.collection.objects if item.type == "MESH" and item != ground}:
            mesh.materials.clear()
            mesh.materials.append(black)
        main = look.node_tree.nodes["Principled BSDF"]
        main.inputs["Emission Color"].default_value, main.inputs["Emission Strength"].default_value = (1, 1, 1, 1), 1.0
        for item in [item for item in scene.collection.objects if item.type == "LIGHT"]:
            bpy.data.objects.remove(item)
    if kind == "mirror":
        # From as far under the floor as the eye is above it. The floor still throws its light up into the hall.
        ground.visible_camera = False
        shot["eye"] = (*shot["eye"][:2], -shot["eye"][2])
        shot["size"], shot["shift"] = shot["mirror"][0], (0.0, shot["mirror"][1])

    # The lamps overhead would show the floor flat. So they burn lower, and a long light just out of sight grazes the concrete.
    for index in range(len(hall["GROUPS"])):
        bpy.data.materials[f"lamp{index}"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 15
    graze = bpy.data.lights.new("graze", "AREA")
    graze.shape, graze.size, graze.size_y, graze.energy, graze.color = "RECTANGLE", 5.0, 0.35, 210, (0.90, 0.95, 1.0)
    graze.spread = math.radians(110)
    lamp = bpy.data.objects.new("graze", graze)
    lamp.location = (8.2, 2.4, 0.50)
    lamp.rotation_euler = (0, math.radians(86), math.radians(8))
    lamp.visible_camera = lamp.visible_glossy = False
    if kind != "floor":
        scene.collection.objects.link(lamp)

    eye = hall["shoot"](shot, size, samples)
    eye.data.dof.use_dof = True
    eye.data.dof.focus_distance, eye.data.dof.aperture_fstop = shot["sharp"], shot["stop"]
    render, cycles = scene.render, scene.cycles
    image = render.image_settings
    out.mkdir(parents=True, exist_ok=True)
    cycles.use_denoising, cycles.denoiser = True, "OPENIMAGEDENOISE"
    if quick:
        scene.view_settings.view_transform, scene.view_settings.look = "AgX", "AgX - Medium High Contrast"
        scene.view_settings.exposure = 1.1
        image.file_format = "PNG"
    else:
        if hasattr(image, "media_type"):
            image.media_type = "IMAGE"
        image.file_format, image.color_depth, image.exr_codec = "OPEN_EXR", "16", "ZIP"
    render.filepath = str(out / f"{frame}-{kind}")
    bpy.ops.render.render(write_still=True)
    print("written", render.filepath, cycles.device)


if __name__ == "__main__":
    main()
