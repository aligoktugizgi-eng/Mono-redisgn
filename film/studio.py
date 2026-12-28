"""
The film studio: everything the shots share. Blender (Cycles) renders scene-linear EXR frames,
grade.py turns them into film pictures afterwards.

Axes are Blender's: x right, y away from the viewer, z up. One unit is about one metre in the halls;
the floor model keeps the scale of the website (slab 2.4 x 1.7 x 0.44).
"""
import math
import os
import sys
import time
from pathlib import Path

import bpy  # first: it brings the other two
import addon_utils
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector

HERE = Path(__file__).resolve().parent
WORK = HERE.parent
TEXTURES = Path(os.environ.get("FLOOR_TEXTURES", HERE / "floor/textures"))
MODEL = Path(os.environ.get("FLOOR_MODEL", HERE / "floor/raw.glb"))
FPS = 24
CARD = os.environ.get("CARD", "0") == "1"                    # render on the graphics card
SHUTTER = float(os.environ.get("SHUTTER", "0"))              # share of a frame the shutter stays open: 0.5 is a film camera, 0 no motion blur
UNTIL = float(os.environ.get("UNTIL", "0"))                  # stop in time for this moment (seconds since 1970); the next run goes on from there

WHITE, COOL, NAVY = (1.0, 0.985, 0.965), (0.80, 0.89, 1.0), (0.32, 0.52, 1.0)


# ---------------------------------------------------------------------------------------------- set up
def card():
    """Finds the graphics card and hands the work to it. Returns what it found, or None."""
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            prefs.compute_device_type = kind
        except TypeError:
            continue
        getattr(prefs, "refresh_devices", getattr(prefs, "get_devices", None))()
        found = [d for d in prefs.devices if d.type == kind]
        if found:
            for d in prefs.devices:
                d.use = d.type == kind
            return f"{kind} {found[0].name}"
    return None


def start(width=1920, height=1080, spp=24, threshold=0.02, bounces=(10, 6, 8, 2), world=((0.75, 0.86, 1.0), 0.0), clamp=6.0, quality="BALANCED"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon_utils.enable("cycles")
    scene = bpy.context.scene
    render, cycles = scene.render, scene.cycles
    render.engine = "CYCLES"
    render.resolution_x, render.resolution_y, render.resolution_percentage = width, height, 100
    render.fps = FPS
    render.use_persistent_data = True
    image = render.image_settings
    if hasattr(image, "media_type"):
        image.media_type = "IMAGE"
    image.file_format, image.color_mode, image.color_depth, image.exr_codec = "OPEN_EXR", "RGB", "16", "ZIP"
    found = card() if CARD else None
    if CARD:
        print("@@ card:", found, flush=True)
        assert found, "no graphics card found"
    cycles.device, cycles.samples = "GPU" if found else "CPU", spp
    cycles.use_adaptive_sampling, cycles.adaptive_threshold, cycles.adaptive_min_samples = True, threshold, max(6, spp // 4)
    cycles.use_denoising, cycles.denoiser = True, "OPENIMAGEDENOISE"
    cycles.denoising_input_passes, cycles.denoising_prefilter = "RGB_ALBEDO_NORMAL", "FAST"
    if hasattr(cycles, "denoising_quality"):
        cycles.denoising_quality = quality
    if found:
        cycles.denoising_use_gpu = True
    cycles.max_bounces, cycles.glossy_bounces, cycles.transmission_bounces, cycles.diffuse_bounces = bounces
    cycles.volume_bounces, cycles.transparent_max_bounces = 0, 8
    cycles.caustics_reflective = cycles.caustics_refractive = False
    cycles.sample_clamp_indirect, cycles.sample_clamp_direct, cycles.blur_glossy = clamp, 0, 0.3
    cycles.use_light_tree = True
    scene.world = bpy.data.worlds.new("dusk")
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes["Background"]
    sky.inputs[0].default_value, sky.inputs[1].default_value = (*world[0], 1), world[1]
    return scene


# ---------------------------------------------------------------------------------------------- materials
class Material:
    """A few shortcuts around Blender's shader nodes."""

    def __init__(self, name, **values):
        self.made = bpy.data.materials.new(name)
        self.made.use_nodes = True
        self.tree = self.made.node_tree
        self.main = self.tree.nodes["Principled BSDF"]
        for key, value in values.items():
            if key.endswith("Color") and len(value) == 3:
                value = (*value, 1)
            self.main.inputs[key.replace("_", " ")].default_value = value

    def node(self, kind, inputs=None, **settings):
        node = self.tree.nodes.new(f"ShaderNode{kind}")
        for key, value in settings.items():
            setattr(node, key, value)
        for key, value in (inputs or {}).items():
            node.inputs[key].default_value = value
        return node

    def link(self, start_, end):
        self.tree.links.new(start_, end)
        return self

    def maths(self, operation, a, b=None, c=None, clamp=False):
        node = self.node("Math", operation=operation, use_clamp=clamp)
        for i, x in enumerate((a, b, c)):
            if x is None:
                continue
            if isinstance(x, (int, float)):
                node.inputs[i].default_value = x
            else:
                self.link(x, node.inputs[i])
        return node.outputs[0]

    def vector(self, operation, a, b=None):
        node = self.node("VectorMath", operation=operation)
        for i, x in ((0, a), (3 if operation == "SCALE" else 1, b)):
            if x is None:
                continue
            if isinstance(x, (int, float, tuple)):
                node.inputs[i].default_value = x
            else:
                self.link(x, node.inputs[i])
        return node.outputs[0]

    def picture(self, name, colour=True, vector=None, interpolation="Cubic"):
        path = name if os.path.isabs(str(name)) else TEXTURES / name
        image = bpy.data.images.load(str(path), check_existing=True)
        image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
        node = self.node("TexImage", image=image, interpolation=interpolation)
        if vector is not None:
            self.link(vector, node.inputs[0])
        return node.outputs[0]

    def where(self, space="Position"):
        return self.node("NewGeometry").outputs[space]

    def noise(self, scale, detail=2, rough=0.5, vector=None, **more):
        node = self.node("TexNoise", {"Scale": scale, "Detail": detail, "Roughness": rough}, **more)
        self.link(vector or self.where(), node.inputs["Vector"])
        return node.outputs[0]

    def bump(self, height, distance, strength=1.0, normal=None):
        node = self.node("Bump", {"Strength": strength, "Distance": distance})
        self.link(height, node.inputs["Height"])
        if normal is not None:
            self.link(normal, node.inputs["Normal"])
        return node.outputs[0]

    def waves(self, height, scale, detail):
        """Resin never sets perfectly flat."""
        self.link(self.bump(self.noise(scale, detail), height), self.main.inputs["Normal"])
        return self

    def ramp(self, value, stops, constant=False):
        node = self.node("ValToRGB")
        node.color_ramp.interpolation = "CONSTANT" if constant else "LINEAR"
        items = node.color_ramp.elements
        full = [(p, (c,) * 3 + (1,) if isinstance(c, (int, float)) else (*c, 1)) for p, c in stops]
        items[0].position, items[0].color = full[0]
        items[-1].position, items[-1].color = full[-1]
        for p, c in full[1:-1]:
            items.new(p).color = c
        self.link(value, node.inputs[0])
        return node.outputs[0]


def concrete(name, wall, lift=1.0):
    """The site's concrete: colour, slope and roughness from its own generator."""
    m = Material(name, Specular_IOR_Level=0.45)
    colour = m.picture(f"floor-{name}.webp")
    detail = m.node("SeparateColor")
    m.link(m.picture(f"floor-{name}-n.webp", colour=False), detail.inputs[0])
    m.link(detail.outputs[2], m.main.inputs["Roughness"])
    grey = m.node("RGBToBW")
    m.link(colour, grey.inputs[0])
    depth = m.maths("MULTIPLY_ADD", grey.outputs[0], 0.55 * lift, 0.62 * lift)
    m.link(m.vector("SCALE", colour, depth), m.main.inputs["Base Color"])
    normal = m.where("Normal")
    if wall:  # slopes run along the wall and up it
        turned = m.node("NewGeometry").outputs["Normal"]
        up = m.node("CombineXYZ", {2: 1.0}).outputs[0]
        along, across = m.vector("CROSS_PRODUCT", up, turned), up
    else:  # or along both sides of the top, which turns with the model
        frame = m.node("VectorTransform", vector_type="VECTOR", convert_from="OBJECT", convert_to="WORLD")
        frame.inputs[0].default_value = (1, 0, 0)
        along = frame.outputs[0]
        frame = m.node("VectorTransform", vector_type="VECTOR", convert_from="OBJECT", convert_to="WORLD")
        frame.inputs[0].default_value = (0, 1, 0)
        across = frame.outputs[0]
    for i, axis in enumerate((along, across)):
        normal = m.vector("ADD", normal, m.vector("SCALE", axis, m.maths("MULTIPLY_ADD", detail.outputs[i], 2.0, -1.0)))
    m.link(m.vector("NORMALIZE", normal), m.main.inputs["Normal"])
    return m.made


def filled(name, rough, body, waves, ior=1.5):
    """Something light passes through, with whatever floats in it."""
    m = Material(name, Roughness=rough, IOR=ior, Transmission_Weight=1.0, Base_Color=(1, 1, 1)).waves(*waves)
    kind, values = body
    m.link(m.node(kind, values).outputs[0], m.tree.nodes["Material Output"].inputs["Volume"])
    return m.made


def quartz(shades=((0.0, 0.035), (0.46, 0.08), (0.72, 0.17), (0.91, 0.42)), rough=0.25):
    m = Material("quartz", Roughness=rough)
    m.link(m.ramp(m.node("ObjectInfo").outputs["Random"], shades, constant=True), m.main.inputs["Base Color"])
    return m.made


def glow(name, colour, strength, fades=False, soft=0.0, thin=False):
    """A lamp. fades: brightest at its foot. soft: share of the width that falls off on both sides. thin: light passes through it."""
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    emit = tree.nodes.new("ShaderNodeEmission")
    emit.name = "emit"
    emit.inputs[0].default_value, emit.inputs[1].default_value = (*colour, 1), strength
    if fades or soft:
        split = tree.nodes.new("ShaderNodeSeparateXYZ")
        tree.links.new(tree.nodes.new("ShaderNodeUVMap").outputs[0], split.inputs[0])
        power = tree.nodes.new("ShaderNodeMath")
        power.operation, power.name = "MULTIPLY", "power"
        power.inputs[1].default_value = strength
        fall = tree.nodes.new("ShaderNodeMapRange")
        fall.interpolation_type = "SMOOTHERSTEP"
        if fades:
            fall.inputs[3].default_value, fall.inputs[4].default_value = 1, 0
            tree.links.new(split.outputs[1], fall.inputs[0])
        else:
            fold = tree.nodes.new("ShaderNodeMath")
            fold.operation = "PINGPONG"
            fold.inputs[1].default_value = 0.5
            tree.links.new(split.outputs[0], fold.inputs[0])
            fall.inputs[2].default_value = max(soft, 1e-3)
            tree.links.new(fold.outputs[0], fall.inputs[0])
        tree.links.new(fall.outputs[0], power.inputs[0])
        tree.links.new(power.outputs[0], emit.inputs[1])
    shine = emit
    if thin:
        shine = tree.nodes.new("ShaderNodeAddShader")
        tree.links.new(emit.outputs[0], shine.inputs[0])
        tree.links.new(tree.nodes.new("ShaderNodeBsdfTransparent").outputs[0], shine.inputs[1])
    tree.links.new(shine.outputs[0], tree.nodes.new("ShaderNodeOutputMaterial").inputs[0])
    return material


def soft_strip(name, colour, strength):
    """One of a row of lamps, each twice as wide as its place and fading to both sides: neighbours add up to an even
    light, so a bar can glide along the row without steps."""
    return glow(name, colour, strength, soft=0.5, thin=True)


def strength(material, value, frame=None):
    """Sets a lamp's strength, and keys it when a frame is given."""
    nodes = material.node_tree.nodes
    socket = nodes["power"].inputs[1] if "power" in nodes else nodes["emit"].inputs[1]
    socket.default_value = value
    if frame is not None:
        socket.keyframe_insert("default_value", frame=frame)


# ---------------------------------------------------------------------------------------------- objects
def add(name, mesh, material=None, parent=None, place=None):
    item = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(item)
    if material is not None:
        mesh.materials.clear()
        mesh.materials.append(material)
    if parent is not None:
        item.parent = parent
    if place is not None:
        item.location = place
    return item


def empty(name, parent=None, place=(0, 0, 0)):
    item = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(item)
    item.parent, item.location = parent, place
    return item


def dress(item, material):
    item.data.materials.clear()
    item.data.materials.append(material)


_boxes = {}


def box(name, centre, size, material, parent=None):
    """Boxes that share a material share one mesh, so thousands cost nothing."""
    mesh = _boxes.get(material.name)
    if mesh is None or mesh.name not in bpy.data.meshes:
        shape = bmesh.new()
        bmesh.ops.create_cube(shape, size=1)
        mesh = _boxes[material.name] = bpy.data.meshes.new(f"box {material.name}")
        shape.to_mesh(mesh)
        shape.free()
        mesh.materials.append(material)
    item = bpy.data.objects.new(name, mesh)
    item.location, item.scale, item.parent = centre, size, parent
    bpy.context.scene.collection.objects.link(item)
    return item


def panel(name, centre, normal, size, material, up=(0, 0, 1), camera=False, parent=None):
    """A glowing rectangle. Unless told otherwise the camera does not see it, only what it does to surfaces."""
    n = Vector(normal).normalized()
    right = Vector(up).cross(n).normalized()
    top = n.cross(right)
    mesh = bpy.data.meshes.new(name)
    corners = [right * (a * size[0] / 2) + top * (b * size[1] / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    mesh.from_pydata([tuple(c) for c in corners], [], [(0, 1, 2, 3)])
    spots = mesh.uv_layers.new()
    for i, spot in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        spots.data[i].uv = spot
    item = add(name, mesh, material, parent, centre)
    item.visible_camera = camera
    return item


def plane(name, size, material, z=0.0):
    x, y = size if isinstance(size, tuple) else (size, size)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(-x / 2, -y / 2, 0), (x / 2, -y / 2, 0), (x / 2, y / 2, 0), (-x / 2, y / 2, 0)], [], [(0, 1, 2, 3)])
    return add(name, mesh, material, place=(0, 0, z))


def height_mesh(name, z, x, y, material=None, uv=True):
    """A smooth surface from a height field z[row, column] over the coordinates x (columns) and y (rows)."""
    rows, cols = z.shape
    xx, yy = np.meshgrid(x, y)
    points = np.stack([xx, yy, z], -1).reshape(-1, 3).astype(np.float32)
    index = np.arange(rows * cols, dtype=np.int32).reshape(rows, cols)
    quads = np.stack([index[:-1, :-1], index[:-1, 1:], index[1:, 1:], index[1:, :-1]], -1).reshape(-1, 4)
    if (x[1] - x[0]) * (y[1] - y[0]) < 0:
        quads = quads[:, ::-1]
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(points))
    mesh.vertices.foreach_set("co", points.ravel())
    mesh.loops.add(quads.size)
    mesh.loops.foreach_set("vertex_index", quads.ravel())
    mesh.polygons.add(len(quads))
    mesh.polygons.foreach_set("loop_start", np.arange(0, quads.size, 4, dtype=np.int32))
    mesh.update(calc_edges=True)
    mesh.shade_smooth()
    if uv:
        u, v = np.meshgrid(np.linspace(0, 1, cols), np.linspace(0, 1, rows))
        flat = np.stack([u, v], -1).reshape(-1, 2)[quads.ravel()].astype(np.float32)
        mesh.uv_layers.new(name="UVMap").data.foreach_set("uv", flat.ravel())
    return add(name, mesh, material)


# ---------------------------------------------------------------------------------------------- camera
def camera(lens=50.0, f=None, focus=None):
    data = bpy.data.cameras.new("camera")
    item = bpy.data.objects.new("camera", data)
    scene = bpy.context.scene
    scene.collection.objects.link(item)
    scene.camera = item
    data.sensor_width, data.lens, data.clip_start, data.clip_end = 36, lens, 0.001, 500
    if f:
        data.dof.use_dof, data.dof.aperture_fstop, data.dof.aperture_blades = True, f, 0
        data.dof.focus_distance = focus or 1.0
    return item


def look(item, eye, target, roll=0.0, frame=None):
    eye, target = Vector(eye), Vector(target)
    turn = (target - eye).to_track_quat("-Z", "Y")
    if roll:
        turn = turn @ Euler((0, 0, roll)).to_quaternion()
    item.rotation_mode = "QUATERNION"
    if frame is not None and "last" in item:
        if Vector(item["last"]).dot(Vector(turn)) < 0:
            turn.negate()
    item.location, item.rotation_quaternion = eye, turn
    item["last"] = tuple(turn)
    if frame is not None:
        item.keyframe_insert("location", frame=frame)
        item.keyframe_insert("rotation_quaternion", frame=frame)


def orbit(target, azimuth, elevation, distance):
    """Where a camera stands: turned from the front, and raised above the horizon. Radians."""
    t = Vector(target)
    return t + distance * Vector((math.sin(azimuth) * math.cos(elevation), -math.cos(azimuth) * math.cos(elevation), math.sin(elevation)))


# ---------------------------------------------------------------------------------------------- time
def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smooth(a, b, x):
    t = clamp((x - a) / (b - a)) if b != a else float(x >= b)
    return t * t * (3 - 2 * t)


def smoother(a, b, x):
    t = clamp((x - a) / (b - a)) if b != a else float(x >= b)
    return t * t * t * (t * (6 * t - 15) + 10)


def expo_out(a, b, x, k=7.0):
    t = clamp((x - a) / (b - a))
    return (1 - math.exp(-k * t)) / (1 - math.exp(-k))


def mix(a, b, t):
    if isinstance(a, (tuple, list, Vector)):
        return tuple(p + (q - p) * t for p, q in zip(a, b))
    return a + (b - a) * t


def linear_keys():
    """Every frame is keyed, so nothing may ease between keys."""
    for action in bpy.data.actions:
        curves = getattr(action, "fcurves", None)
        if curves is None or len(curves) == 0:
            curves = [c for layer in action.layers for strip in layer.strips for bag in strip.channelbags for c in bag.fcurves]
        for curve in curves:
            for key in curve.keyframe_points:
                key.interpolation = "LINEAR"


# ---------------------------------------------------------------------------------------------- render
def movers(animate, frames):
    """The objects that change place, found by posing the scene at a dozen moments."""
    def pose():
        return {o: (tuple(o.location), tuple(o.rotation_quaternion if o.rotation_mode == "QUATERNION" else o.rotation_euler), tuple(o.scale)) for o in bpy.context.scene.objects}
    first, found = None, []
    for f in np.linspace(min(frames) - 6, max(frames) + 6, 14).tolist():
        animate(f / FPS, f)
        now = pose()
        first = first or now
        found += [o for o in now if now[o] != first[o] and o not in found]
    return found


def key(item, frame):
    """Keys where an object stands. Turning goes the short way."""
    path = "rotation_euler"
    if item.rotation_mode == "QUATERNION":
        path, now = "rotation_quaternion", item.rotation_quaternion.copy()
        if "turned" in item and sum(p * q for p, q in zip(item["turned"], now)) < 0:
            now.negate()
            item.rotation_quaternion = now
        item["turned"] = tuple(now)
    for name in ("location", path, "scale"):
        item.keyframe_insert(name, frame=frame)


def swap(part, path):
    """Gives a finished file its name. A virus scanner may still be reading it: then try again."""
    for _ in range(40):
        try:
            return os.replace(part, path)
        except PermissionError:
            time.sleep(.25)
    os.replace(part, path)


def shoot(folder, frames, animate=None, name="f", crisp=(), shape=None):
    """Renders the frames that are not there yet. animate(second, frame) poses the scene.
    With SHUTTER everything that moves is blurred as in a film camera, except the objects in `crisp`.
    shape = (object, function): a surface that flows; function(second) returns its points."""
    scene = bpy.context.scene
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    whole, frames = list(frames), [f for f in frames if not (folder / f"{name}{f:04d}.exr").exists()]
    if not frames:
        return
    moving, flow = [], None
    if SHUTTER and animate:
        scene.render.use_motion_blur, scene.render.motion_blur_shutter = True, SHUTTER
        bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
        moving = movers(animate, whole)
        for item in crisp:
            item.cycles.use_motion_blur = False
        if shape:
            item = shape[0]
            opens, shuts = item.shape_key_add(name="opens"), item.shape_key_add(name="shuts")
            flow = lambda f: (opens.data.foreach_set("co", shape[1]((f - SHUTTER / 2) / FPS)), shuts.data.foreach_set("co", shape[1]((f + SHUTTER / 2) / FPS)))
        print("@@ moving:", ", ".join(o.name for o in moving), flush=True)
    frames.sort(key=lambda f: (f % 24 != 0, f % 8 != 0, f))   # a few from everywhere first, so the shot can be judged early
    began, longest = time.time(), 0
    for count, f in enumerate(frames, 1):
        if UNTIL and time.time() + 1.6 * longest + 4 > UNTIL:
            print(f"@@ {folder.name} pause, {len(frames) - count + 1} left", flush=True)
            sys.exit(3)
        tick = time.time()
        if moving or flow:
            for at, open_ in ((f - SHUTTER / 2, 0.0), (f + SHUTTER / 2, 1.0)):
                animate(at / FPS, at)
                for item in moving:
                    key(item, at)
                if flow:
                    shuts.value = open_
                    shuts.keyframe_insert("value", frame=at)
            if flow:
                flow(f)
        if animate:
            animate(f / FPS, f)
        scene.frame_set(f)
        path = folder / f"{name}{f:04d}.exr"
        scene.render.filepath = str(folder / f".{name}{f:04d}.part.exr")
        bpy.ops.render.render(write_still=True)
        swap(scene.render.filepath, path)
        spent, longest = time.time() - began, max(longest, time.time() - tick)
        print(f"@@ {folder.name} {f} {time.time() - tick:.1f}s  {count}/{len(frames)}  left {spent / count * (len(frames) - count) / 60:.1f} min", flush=True)


def arguments():
    """shot.py folder first last step width height spp"""
    a = sys.argv[1:]
    folder = a[0]
    first, last, step, width, height, spp = (int(x) for x in (a[1:] + [0, 0, 1, 960, 540, 24][len(a) - 1:])[:6])
    return folder, range(first, last + 1, step), width, height, spp
