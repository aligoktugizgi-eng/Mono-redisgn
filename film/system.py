"""The layered floor system: reinforced concrete, primer, epoxy with quartz, clear top coat. Shared by scenes 3 and 5."""
import math

import bpy
import bmesh
from mathutils import Euler, Vector

from studio import *  # noqa: F401,F403

# Underside of each layer when the floor is assembled, and its thickness. As in the website's model; not to scale.
REST = {"base": 0.0, "primer": 0.4405, "coating": 0.4745, "topcoat": 0.6765}
TALL = {"primer": 0.033, "coating": 0.2, "topcoat": 0.058}
TOP = REST["topcoat"] + TALL["topcoat"]
HALF = (1.2, 0.85)


def sheet(name, cut, foot, tall, material, parent, edge=0.012, segments=5, round_=0.014):
    """One layer: a sheet with its front corner cut away and rounded edges. Its faces are flat, so reflections stay clean."""
    x, y = HALF
    outline = [(-x, y), (x, y), (x, -(y - cut)), (x - cut, -y), (-x, -y)]
    shape = bmesh.new()
    low = [shape.verts.new((a, b, foot)) for a, b in outline]
    high = [shape.verts.new((a, b, foot + tall)) for a, b in outline]
    shape.faces.new(low)
    shape.faces.new(high)
    for i in range(5):
        shape.faces.new((low[i], low[(i + 1) % 5], high[(i + 1) % 5], high[i]))
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces)
    mesh = bpy.data.meshes.new(name)
    shape.to_mesh(mesh)
    shape.free()
    for face in mesh.polygons:
        face.use_smooth = True
    item = add(name, mesh, material, parent)
    bevel = item.modifiers.new("edge", "BEVEL")
    bevel.width, bevel.segments, bevel.harden_normals = min(edge, tall * 0.3), segments, True
    return item


def materials(clear_rough=0.006):
    out = {}
    out["sides"], out["top"] = concrete("sides", wall=True), concrete("top", wall=False)
    out["steel"] = Material("steel", Base_Color=(0.52, 0.51, 0.49), Metallic=1.0, Roughness=0.33).made
    # A smoked, slightly rough sheet: the primer that soaks into the concrete.
    out["primer"] = filled("primer", 0.10, ("VolumeAbsorption", {"Color": (0.30, 0.37, 0.50, 1), "Density": 26.0}), (0.0006, 14.0, 3))
    out["navy"] = Material("navy", Base_Color=(0.0036, 0.0052, 0.0092), Roughness=0.045, IOR=1.54).waves(0.0007, 2.2, 1).made
    out["bed"] = Material("bed", Base_Color=(0.02, 0.021, 0.024), Roughness=0.6).made
    out["clear"] = filled("clear", clear_rough, ("VolumeAbsorption", {"Color": (0.66, 0.79, 0.97, 1), "Density": 1.5}), (0.0005, 2.0, 1))
    out["quartz"] = quartz()
    return out


def floor(look_, crumbs=True):
    """Imports the slab and lays the sheets on it. Returns the layers, each hanging on its own handle."""
    bpy.ops.import_scene.gltf(filepath=str(MODEL))
    model = {item.name: item for item in bpy.data.objects}
    root = empty("system")
    layers = {name: empty(name, root, (0, 0, REST[name])) for name in REST}
    for name in ("underlay", "primer", "coat-0", "coat-1", "coat-2", "topcoat"):
        bpy.data.objects.remove(model[name])
    for name, material in (("sides", "sides"), ("top", "top"), ("fibres", "steel"), ("crumbs", "sides")):
        dress(model[name], look_[material])
        if name == "crumbs" and not crumbs:
            bpy.data.objects.remove(model[name])
            continue
        model[name].parent = layers["base"] if name != "crumbs" else root
    sheet("primer sheet", 0.80, 0, TALL["primer"], look_["primer"], layers["primer"], 0.009)
    sheet("coat 0", 1.00, 0.0, 0.040, look_["navy"], layers["coating"], 0.005)
    sheet("coat 1", 1.14, 0.0403, 0.050, look_["bed"], layers["coating"], 0.004)
    sheet("coat 2", 1.28, 0.0906, 0.1094, look_["navy"], layers["coating"], 0.012)
    sheet("top sheet", 1.50, 0, TALL["topcoat"], look_["clear"], layers["topcoat"], 0.016)
    model["grains"].parent = layers["coating"]
    model["grains"].location = (0, 0, 0)
    for item in bpy.data.objects:
        if item.parent == model["grains"]:
            dress(item, look_["quartz"])
    return root, layers


def ground(rough=0.17, colour=(0.0030, 0.0040, 0.0062), ior=1.42, waves=(0.0010, 1.1, 2), size=80):
    g = Material("ground", Base_Color=colour, Roughness=rough, IOR=ior)
    g.waves(*waves)
    return plane("ground", size, g.made, z=-0.002)


def haze(rig, power=0.03, colour=(0.24, 0.44, 1.0)):
    """A dim, wide night-blue sky far behind the floor, brightest at the horizon. The ground and the coatings pick it up: black stands out from black."""
    m = glow("haze", colour, power, soft=0.5)
    tree = m.node_tree
    across, power_ = next(n for n in tree.nodes if n.type == "MAP_RANGE"), tree.nodes["power"]
    split = next(n for n in tree.nodes if n.type == "SEPXYZ")
    fall = tree.nodes.new("ShaderNodeMapRange")
    fall.interpolation_type = "SMOOTHERSTEP"
    fall.inputs[3].default_value, fall.inputs[4].default_value = 1, 0
    tree.links.new(split.outputs[1], fall.inputs[0])
    both = tree.nodes.new("ShaderNodeMath")
    both.operation = "MULTIPLY"
    tree.links.new(across.outputs[0], both.inputs[0])
    tree.links.new(fall.outputs[0], both.inputs[1])
    tree.links.new(both.outputs[0], power_.inputs[0])
    return panel("haze", (0, 150, 31), (0, -1, 0), (250, 62), m, parent=rig), m


def shine_only(lamps, things):
    """These lamps light, and are mirrored by, these things alone."""
    group = bpy.data.collections.new("lit")
    for item in things:
        group.objects.link(item)
    for lamp in lamps:
        lamp.light_linking.receiver_collection = group


def lights(rig, tubes=4, power=15.0, key=34.0, rim=14.0, kick=9.0, far=0.10, width=0.20):
    """The website's studio: long tube lamps overhead, a key, a cold rim, a low kick. All hang on one rig that can turn."""
    out = {"tubes": []}
    for i in range(tubes):
        m = glow(f"tube {i}", WHITE, power)
        out["tubes"].append((panel(f"tube {i}", (i * 3.1 - 4.9, 16, 5.4), (0, 0, -1), (width, 29), m, up=(0, 1, 0), parent=rig), m))
    m = glow("far", (0.42, 0.62, 1.0), far, fades=True)
    out["far"] = (panel("far", (0, 20, 6), (0, -1, 0), (30, 12), m, parent=rig), m)
    m = glow("key", WHITE, key)
    out["key"] = (panel("key", (-4.6, -0.6, 4.8), (0.7272, 0.0949, -0.6798), (2.4, 2.4), m, up=(0, 1, 0), parent=rig), m)
    m = glow("rim", COOL, rim)
    out["rim"] = (panel("rim", (5.6, 3.0, 2.4), (-1, -0.5, -0.2), (1.6, 3.2), m, parent=rig), m)
    m = glow("kick", WHITE, kick)
    out["kick"] = (panel("kick", (3.6, -5.2, 0.9), (-0.55, 1, -0.02), (1.2, 1.2), m, parent=rig), m)
    return out
