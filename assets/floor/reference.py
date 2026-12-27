"""
Path-traced picture of the floor model, the truth that studio.ts and materials.ts are measured against.

Same model, same pictures, same camera and same lights as the live scene, but every ray is followed
by Blender's Cycles. Change a light here first, and copy it to studio.ts once the picture is right.

    pip install bpy numpy
    python model.py                              # writes raw.glb, which this reads
    python reference.py reference.png 1200 128   # picture, width, samples
"""

import math
import sys
from pathlib import Path

import bpy  # first: it brings the other two
import bmesh
from mathutils import Vector

HERE = Path(__file__).resolve().parent
TEXTURES = HERE / "../../public/textures"
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "reference.png").resolve()
WIDTH = int(sys.argv[2]) if len(sys.argv) > 2 else 1200
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 128

# The opening view, as in systems.ts: turn, tilt, distance, and the point it looks at.
AZ, POL, DIST, TARGET, FOV = 0.62, 1.1, 7.9, (0, 0.77, 0), 26

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(HERE / "raw.glb"))
model = {item.name: item for item in bpy.data.objects}


def axes(x, y, z):
    """From three.js axes to Blender's."""
    return Vector((x, -z, y))


def studio(x, y, z):
    """The lights turn with the camera, like around a turntable."""
    c, s = math.cos(AZ), math.sin(AZ)
    return axes(c * x + s * z, y, c * z - s * x)


# Materials -----------------------------------------------------------------------------------


class Material:
    """A few shortcuts around Blender's shader nodes."""

    def __init__(self, name, **values):
        self.made = bpy.data.materials.new(name)
        self.made.use_nodes = True
        self.tree = self.made.node_tree
        self.main = self.tree.nodes["Principled BSDF"]
        for key, value in values.items():
            self.main.inputs[key.replace("_", " ")].default_value = value

    def node(self, kind, inputs=None, **settings):
        node = self.tree.nodes.new(f"ShaderNode{kind}")
        for key, value in settings.items():
            setattr(node, key, value)
        for key, value in (inputs or {}).items():
            node.inputs[key].default_value = value
        return node

    def link(self, start, end):
        self.tree.links.new(start, end)

    def vector(self, operation, a, b):
        node = self.node("VectorMath", operation=operation)
        self.link(a, node.inputs[0])
        self.link(b, node.inputs[3 if operation == "SCALE" else 1])
        return node.outputs[0]

    def picture(self, name, colour=True):
        image = bpy.data.images.load(str(TEXTURES / name), check_existing=True)
        image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
        return self.node("TexImage", image=image).outputs[0]

    def waves(self, height, scale, detail):
        """Resin never sets perfectly flat."""
        noise = self.node("TexNoise", {"Scale": scale, "Detail": detail})
        self.link(self.node("NewGeometry").outputs["Position"], noise.inputs["Vector"])
        bump = self.node("Bump", {"Strength": 1.0, "Distance": height})
        self.link(noise.outputs[0], bump.inputs["Height"])
        self.link(bump.outputs[0], self.main.inputs["Normal"])
        return self


def concrete(name, wall):
    m = Material(name, Specular_IOR_Level=0.45)
    colour = m.picture(f"floor-{name}.webp")
    detail = m.node("SeparateColor")
    m.link(m.picture(f"floor-{name}-n.webp", colour=False), detail.inputs[0])
    m.link(detail.outputs[2], m.main.inputs["Roughness"])
    # The same contrast as in the shader.
    grey = m.node("RGBToBW")
    m.link(colour, grey.inputs[0])
    depth = m.node("Math", {1: 0.55, 2: 0.62}, operation="MULTIPLY_ADD")
    m.link(grey.outputs[0], depth.inputs[0])
    m.link(m.vector("SCALE", colour, depth.outputs[0]), m.main.inputs["Base Color"])
    # Slopes run along the wall and up it, or along both sides of the top.
    normal = m.node("NewGeometry").outputs["Normal"]
    up = m.node("CombineXYZ", {2: 1.0}).outputs[0]
    along = m.vector("CROSS_PRODUCT", up, normal) if wall else m.node("CombineXYZ", {0: 1.0}).outputs[0]
    across = up if wall else m.node("CombineXYZ", {1: 1.0}).outputs[0]
    for i, axis in enumerate((along, across)):
        slope = m.node("Math", {1: 2.0, 2: -1.0}, operation="MULTIPLY_ADD")
        m.link(detail.outputs[i], slope.inputs[0])
        normal = m.vector("ADD", normal, m.vector("SCALE", axis, slope.outputs[0]))
    unit = m.node("VectorMath", operation="NORMALIZE")
    m.link(normal, unit.inputs[0])
    m.link(unit.outputs[0], m.main.inputs["Normal"])
    return m.made


def filled(name, rough, body, waves):
    """Something light passes through, with whatever floats in it."""
    m = Material(name, Roughness=rough, IOR=1.5, Transmission_Weight=1.0).waves(*waves)
    m.main.inputs["Base Color"].default_value = (1, 1, 1, 1)
    kind, values = body
    m.link(m.node(kind, values).outputs[0], m.tree.nodes["Material Output"].inputs["Volume"])
    return m.made


def quartz():
    m = Material("quartz", Roughness=0.25)
    ramp = m.node("ValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    shades = ((0.0, 0.035), (0.46, 0.08), (0.72, 0.17), (0.91, 0.42))
    stops = ramp.color_ramp.elements
    stops[-1].position, stops[-1].color = shades[-1][0], (shades[-1][1],) * 3 + (1,)
    stops[0].color = (shades[0][1],) * 3 + (1,)
    for place, shade in shades[1:-1]:
        stops.new(place).color = (shade,) * 3 + (1,)
    m.link(m.node("ObjectInfo").outputs["Random"], ramp.inputs[0])
    m.link(ramp.outputs[0], m.main.inputs["Base Color"])
    return m.made


# The model -----------------------------------------------------------------------------------


def slab(name, cut, foot, tall, material, edge=0.012, half=(1.2, 0.85)):
    """One layer: a sheet with its front corner cut away and rounded edges."""
    x, z = half
    outline = [(-x, -z), (x, -z), (x, z - cut), (x - cut, z), (-x, z)]
    shape = bmesh.new()
    low = [shape.verts.new(axes(a, foot, b)) for a, b in outline]
    high = [shape.verts.new(axes(a, foot + tall, b)) for a, b in outline]
    shape.faces.new(low)
    shape.faces.new(high)
    for i in range(5):
        shape.faces.new((low[i], low[(i + 1) % 5], high[(i + 1) % 5], high[i]))
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces)
    mesh = bpy.data.meshes.new(name)
    shape.to_mesh(mesh)
    shape.free()
    mesh.materials.append(material)
    for face in mesh.polygons:
        face.use_smooth = True
    item = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(item)
    bevel = item.modifiers.new("edge", "BEVEL")
    bevel.width = min(edge, tall * 0.3)
    bevel.segments = 4
    bevel.harden_normals = True


def dress(item, material):
    item.data.materials.clear()
    item.data.materials.append(material)


for name in ("underlay", "primer", "coat-0", "coat-1", "coat-2", "topcoat"):
    bpy.data.objects.remove(model[name])  # rebuilt below, at their place in the opened model
sides = concrete("sides", wall=True)
dress(model["sides"], sides)
dress(model["crumbs"], sides)
dress(model["top"], concrete("top", wall=False))
dress(model["fibres"], Material("steel", Base_Color=(0.4, 0.395, 0.385, 1), Metallic=1.0, Roughness=0.42).made)

smoke = ("VolumePrincipled", {"Color": (0.10, 0.12, 0.16, 1), "Density": 16.0, "Anisotropy": 0.6})
tint = ("VolumeAbsorption", {"Color": (0.72, 0.80, 0.92, 1), "Density": 1.4})
navy = Material("navy", Base_Color=(0.0036, 0.0049, 0.0078, 1), Roughness=0.05, IOR=1.52).waves(0.0008, 2.2, 1).made
bed = Material("bed", Base_Color=(0.02, 0.021, 0.024, 1), Roughness=0.6).made

slab("primer", 0.8, 0.83, 0.03, filled("primer", 0.17, smoke, (0.0006, 14.0, 3)))
slab("coat-0", 1.0, 1.29, 0.036, navy, 0.004)
slab("coat-1", 1.14, 1.324, 0.042, bed, 0.003)
slab("coat-2", 1.28, 1.364, 0.076, navy, 0.010)
slab("topcoat", 1.5, 1.92, 0.045, filled("clear", 0.008, tint, (0.0006, 2.0, 1)))
model["grains"].location = axes(0, 1.29, 0)
stone = quartz()
for item in bpy.data.objects:
    if item.parent == model["grains"]:
        dress(item, stone)

bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -0.001))
hall_floor = Material("ground", Base_Color=(0.0065, 0.0076, 0.0098, 1), Roughness=0.22, IOR=1.5).waves(0.0012, 1.3, 2)
bpy.context.object.data.materials.append(hall_floor.made)


# The studio ----------------------------------------------------------------------------------


def lamp(name, centre, normal, size, strength, colour, up=(0, 1, 0), fades=False):
    """A glowing rectangle. The camera does not see it, only what it does to surfaces."""
    n = Vector(normal).normalized()
    right = Vector(up).cross(n).normalized()
    up = n.cross(right)
    corners = [Vector(centre) + right * (a * size[0] / 2) + up * (b * size[1] / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([studio(*corner) for corner in corners], [], [(0, 1, 2, 3)])
    spots = mesh.uv_layers.new()
    for i, spot in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        spots.data[i].uv = spot
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    glow = tree.nodes.new("ShaderNodeEmission")
    glow.inputs[0].default_value = (*colour, 1)
    glow.inputs[1].default_value = strength
    if fades:  # brightest at its foot
        split = tree.nodes.new("ShaderNodeSeparateXYZ")
        tree.links.new(tree.nodes.new("ShaderNodeUVMap").outputs[0], split.inputs[0])
        fall = tree.nodes.new("ShaderNodeMapRange")
        fall.interpolation_type = "SMOOTHERSTEP"
        fall.inputs[3].default_value, fall.inputs[4].default_value = strength, 0
        tree.links.new(split.outputs[1], fall.inputs[0])
        tree.links.new(fall.outputs[0], glow.inputs[1])
    tree.links.new(glow.outputs[0], tree.nodes.new("ShaderNodeOutputMaterial").inputs[0])
    mesh.materials.append(material)
    item = bpy.data.objects.new(name, mesh)
    item.visible_camera = False
    scene.collection.objects.link(item)


WHITE, COOL = (1.0, 0.985, 0.965), (0.80, 0.89, 1.0)
for i in range(4):
    lamp(f"line-{i}", (i * 3.1 - 4.9, 5.4, -16), (0, -1, 0), (0.20, 29), 15, WHITE, up=(0, 0, 1))
lamp("far end", (0, 6.0, -20), (0, 0, 1), (30, 12), 0.28, COOL, fades=True)
lamp("key", (-4.6, 4.8, 0.6), (0.7272, -0.6798, -0.0949), (2.4, 2.4), 34, WHITE, up=(0, 0, 1))
lamp("rim", (5.6, 2.4, -3.0), (-1, -0.2, 0.5), (1.6, 3.2), 14, COOL)
lamp("kick", (3.6, 0.9, 5.2), (-0.55, -0.02, -1), (1.2, 1.2), 9, WHITE)
scene.world = bpy.data.worlds.new("dusk")
scene.world.use_nodes = True
sky = scene.world.node_tree.nodes["Background"]
sky.inputs[0].default_value, sky.inputs[1].default_value = (0.75, 0.86, 1.0, 1), 0.012

# The picture ---------------------------------------------------------------------------------

camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
scene.collection.objects.link(camera)
scene.camera = camera
target = axes(*TARGET)
camera.location = target + DIST * axes(math.sin(POL) * math.sin(AZ), math.cos(POL), math.sin(POL) * math.cos(AZ))
camera.rotation_euler = (target - camera.location).to_track_quat("-Z", "Y").to_euler()
camera.data.sensor_fit = "VERTICAL"
camera.data.angle = math.radians(FOV)

render = scene.render
render.engine = "CYCLES"
render.resolution_x, render.resolution_y = WIDTH, round(WIDTH / 1.2)
render.filepath = str(OUT)
cycles = scene.cycles
cycles.samples = SAMPLES
cycles.use_denoising = True
cycles.max_bounces, cycles.transmission_bounces, cycles.glossy_bounces, cycles.diffuse_bounces = 10, 8, 6, 3
cycles.volume_bounces = 1
cycles.caustics_reflective = False
cycles.sample_clamp_indirect = 4.0
cycles.blur_glossy = 0.3
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
bpy.ops.render.render(write_still=True)
