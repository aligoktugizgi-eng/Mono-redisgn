"""
Scene 2, stone: a pile of crushed rock, the first ingredient of every floor, with light travelling over it.
    python s2rock.py out.exr width height spp
The pile is dropped once with rigid-body physics and kept in floor/rocks.npz.
"""
from studio import *
from groups import *
import bmesh
from numba import njit, prange
from mathutils import Quaternion

PILE = Path(__file__).parent / "floor/rocks.npz"
SHAPES, LAST = 12, 300
TABLE = np.random.default_rng(5).permutation(256)
SLOPES = np.array([(1, 1, 0), (-1, 1, 0), (1, -1, 0), (-1, -1, 0), (1, 0, 1), (-1, 0, 1), (1, 0, -1), (-1, 0, -1), (0, 1, 1), (0, -1, 1), (0, 1, -1), (0, -1, -1)], float)


@njit
def fade(f):
    return f ** 3 * (f * (f * 6 - 15) + 10)


@njit(parallel=True)
def noise(p, octaves, gain, table, slopes):
    out = np.zeros(len(p))
    for j in prange(len(p)):
        x, y, z, size = p[j, 0], p[j, 1], p[j, 2], 1.0
        for _ in range(octaves):
            ix, iy, iz = int(math.floor(x)), int(math.floor(y)), int(math.floor(z))
            fx, fy, fz = x - ix, y - iy, z - iz
            wx, wy, wz = fade(fx), fade(fy), fade(fz)
            for a in (0, 1):
                for b in (0, 1):
                    for c in (0, 1):
                        s = slopes[table[(table[(table[(ix + a) & 255] + ((iy + b) & 255)) & 255] + ((iz + c) & 255)) & 255] % 12]
                        share = (wx if a else 1 - wx) * (wy if b else 1 - wy) * (wz if c else 1 - wz)
                        out[j] += size * share * ((fx - a) * s[0] + (fy - b) * s[1] + (fz - c) * s[2])
            x, y, z, size = x * 2.03 + 17.3, y * 2.03 + 17.3, z * 2.03 + 17.3, size * gain
    return out


def lumps(p, octaves=1, gain=.5):
    """Smooth random lumps in space, about -1 to 1."""
    return noise(p, octaves, gain, TABLE, SLOPES)


def spread(rng, count, apart):
    """Directions that keep their distance from each other."""
    found = []
    while len(found) < count:
        n = rng.normal(size=3); n /= np.linalg.norm(n)
        if all(n @ m < math.cos(apart) for m in found):
            found.append(n)
    return np.array(found)


def rock(seed, detail):
    """Crushed stone: a body cut by broken, slightly uneven faces, with chipped edges. Radius about 1."""
    rng = np.random.default_rng(100 + seed)
    shape = bmesh.new(); bmesh.ops.create_icosphere(shape, subdivisions=detail, radius=1)
    mesh = bpy.data.meshes.new(f"rock{seed}.{detail}"); shape.to_mesh(mesh); shape.free()
    d = np.empty(len(mesh.vertices) * 3, np.float32); mesh.vertices.foreach_get("co", d); d = d.reshape(-1, 3).astype(float)
    d /= np.linalg.norm(d, axis=1)[:, None]
    big, chips = spread(rng, 11, .62), spread(rng, 30, .34)
    reach = []
    for faces, near, far, uneven, freq in ((big, .60, .88, .045, 1.7), (chips, .86, 1.0, .03, 3.1)):
        for n in faces:
            c = rng.uniform(near, far) * (1 + uneven * lumps(d * freq + rng.uniform(0, 200, 3), 4, .58))
            reach.append(c / np.maximum(d @ n, .08))
    reach = np.array(reach); low = reach.min(0); k = 80
    r = low - np.log(np.exp(-k * (reach - low)).sum(0)) / k                      # edges are a little worn, not razor sharp
    r += .016 * lumps(d * 5.5 + 31 * seed, 6, .64) * r - .06 * np.maximum(0, lumps(d * 2.6 + 7 * seed, 3) - .30)
    p = d * r[:, None] * np.array((1, rng.uniform(.74, .95), rng.uniform(.56, .78)))
    mesh.vertices.foreach_set("co", p.astype(np.float32).ravel()); mesh.update(); mesh.shade_smooth()
    return mesh


def drop():
    """Let the stones fall into a box."""
    scene, rng = bpy.context.scene, np.random.default_rng(8)
    bpy.ops.rigidbody.world_add(); world = scene.rigidbody_world
    world.collection = bpy.data.collections.new("bodies"); world.substeps_per_frame, world.solver_iterations = 12, 20
    world.point_cache.frame_start, world.point_cache.frame_end = 1, LAST
    plain, wall = [rock(i, 4) for i in range(SHAPES)], Material("wall").made
    def body(item, kind, shape):
        world.collection.objects.link(item); bpy.context.view_layer.objects.active = item
        bpy.ops.rigidbody.object_add(type=kind); b = item.rigid_body
        b.collision_shape, b.friction, b.restitution, b.use_margin, b.collision_margin = shape, .75, 0, True, .003
        return b
    for name, at, size in (("floor", (0, .6, -.5), (12, 12, 1)), ("a", (-3.7, .6, 6), (1, 12, 13)), ("b", (3.7, .6, 6), (1, 12, 13)), ("c", (0, -3.0, 6), (12, 1, 13)), ("d", (0, 4.6, 6), (12, 1, 13))):
        body(box(name, at, size, wall), "PASSIVE", "BOX")
    made = []
    for i in range(620):
        large = i % 31 < 11
        size = rng.uniform(.30, .50) if large else rng.uniform(.07, .19)
        item = bpy.data.objects.new(f"r{i}", plain[i % SHAPES]); scene.collection.objects.link(item)
        turn = Quaternion(rng.normal(size=4)).normalized()
        item.rotation_mode, item.location, item.rotation_quaternion, item.scale = "QUATERNION", (rng.uniform(-2.7, 2.7), rng.uniform(-2.0, 3.6), .4 + i * .016), turn, (size,) * 3
        b = body(item, "ACTIVE", "CONVEX_HULL"); b.mass = size ** 3 * 100; b.linear_damping, b.angular_damping = .08, .35
        made.append((item, size, i % SHAPES))
    for frame in range(1, LAST + 1):
        scene.frame_set(frame)
    graph = bpy.context.evaluated_depsgraph_get(); rows = []
    for item, size, shape in made:
        m = item.evaluated_get(graph).matrix_world; rows.append((shape, size, *m.to_translation(), *m.to_quaternion()))
    rows = np.array(rows, np.float32); rows = rows[(rows[:, 4] > -.2) & (rows[:, 4] < 4) & (np.abs(rows[:, 2]) < 3.4)]
    np.savez_compressed(PILE, rocks=rows); print("@@ pile", len(rows), "stones, highest", rows[:, 4].max().round(2), flush=True)


def granite():
    m = Material("rock", Specular_IOR_Level=.5, Coat_Weight=.30, Coat_Roughness=.20)
    info = m.node("ObjectInfo").outputs["Random"]; local = m.node("TexCoord").outputs["Object"]
    apart = m.vector("SCALE", (31.0, 17.0, 23.0)); m.link(m.maths("MULTIPLY", info, 7.0), apart.node.inputs[3]); p = m.vector("ADD", local, apart)
    def cells(scale):
        node = m.node("TexVoronoi", {"Scale": scale}); m.link(p, node.inputs["Vector"]); split = m.node("SeparateColor"); m.link(node.outputs["Color"], split.inputs[0])
        return node.outputs["Color"], split.outputs
    _, part = cells(27); colour, tiny = cells(85)
    body = m.ramp(m.maths("MULTIPLY_ADD", m.noise(2.3, 6, .62, p), .75, m.maths("MULTIPLY", info, .42)), ((.2, (.024, .027, .033)), (.48, (.070, .074, .083)), (.72, (.15, .15, .155)), (.95, (.32, .305, .29))))
    speck = m.ramp(part[0], ((0, .50), (.5, .85), (.78, 1.35), (.92, 2.4)), constant=True)
    dust = m.ramp(tiny[1], ((0, .66), (.5, 1.0), (.88, 1.7)), constant=True)
    m.link(m.vector("MULTIPLY", m.vector("MULTIPLY", body, speck), dust), m.main.inputs["Base Color"])
    flake = m.ramp(tiny[0], ((0, 0), (.95, 1)), constant=True)                                   # small mica faces that flash as the light passes
    rough = m.maths("ADD", .34, m.maths("MULTIPLY", m.noise(9, 5, .7, p), .36))
    m.link(m.maths("MULTIPLY", rough, m.maths("SUBTRACT", 1.0, m.maths("MULTIPLY", flake, .62))), m.main.inputs["Roughness"])
    n = m.bump(m.noise(7, 10, .70, p), .06, .9); n = m.bump(part[1], .004, .7, n); n = m.bump(m.noise(110, 5, .72, p), .005, .9, n)
    m.link(n, m.main.inputs["Coat Normal"])
    tilt = m.vector("SCALE", m.vector("SUBTRACT", colour, (.5, .5, .5))); m.link(m.maths("MULTIPLY", flake, .55), tilt.node.inputs[3])
    m.link(m.vector("NORMALIZE", m.vector("ADD", n, tilt)), m.main.inputs["Normal"])
    return m.made


if __name__ == "__main__":
    out, W, H, SPP = sys.argv[1], *(int(x) for x in sys.argv[2:5])
    start(W, H, SPP, bounces=(5, 3, 0, 3), clamp=10)
    if not PILE.exists():
        drop(); start(W, H, SPP, bounces=(5, 3, 0, 3), clamp=10)
    rows, stone = np.load(PILE)["rocks"], granite()
    fine, plain = [rock(i, int(os.environ.get("DETAIL", 8))) for i in range(SHAPES)], [rock(i, 6) for i in range(SHAPES)]
    for mesh in fine + plain:
        mesh.materials.append(stone)
    for i, (shape, size, x, y, z, *turn) in enumerate(rows.tolist()):
        item = bpy.data.objects.new(f"r{i}", (fine if size > .25 else plain)[int(shape)]); bpy.context.scene.collection.objects.link(item)
        item.rotation_mode, item.location, item.rotation_quaternion, item.scale = "QUATERNION", (x, y, z), turn, (size,) * 3
    dark = Material("ground", Base_Color=(.012, .013, .016), Roughness=.8); plane("ground", (14, 14), dark.made)
    top = float(np.percentile(rows[:, 4][rows[:, 1] > .25], 80))
    cam = camera(lens=60, f=1, focus=5)
    at = Vector((.0, .05, top)); eye = at + Vector((-.75, -4.05, 2.75)); look(cam, eye, at)
    cam.data.dof.focus_distance = (at - eye).length - .25; cam.data.dof.aperture_fstop = .9
    rig = empty("rig"); rig.rotation_euler = (0, 0, .5); groups = {}; N = 26
    for i in range(N):
        a = math.radians(-84 + 168 * i / (N - 1))
        g = glow(f"s{i:02d}", WHITE, 26); groups[f"s{i:02d}"] = [panel(f"s{i:02d}", (7 * math.sin(a), .6, top + 7 * math.cos(a)), (-math.sin(a), 0, -math.cos(a)), (7 * math.radians(168) / N * .95, 5), g, up=(0, 1, 0), parent=rig)]
    g = glow("rim", (.42, .62, 1.0), 30); groups["rim"] = [panel("rim", (1.2, 6.5, top + 1.5), (0, -1, -.17), (5, .6), g)]
    grouped(groups)
    shoot_groups(out, W, H, SPP)
