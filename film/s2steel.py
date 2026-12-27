"""
Scene 2, steel: hooked steel fibres fall in slow motion onto a dark mirror and come to rest.
The fall is simulated once (fibres as thin boxes that collide), then rendered frame by frame.
    python s2steel.py folder first last step width height spp
"""
from studio import *
import random

folder, frames, W, H, SPP = arguments()
start(W, H, SPP, threshold=0.02, bounces=(6, 6, 0, 1), clamp=8)
scene = bpy.context.scene
random.seed(4)
L, R_, HOOK = 0.060, 0.00048, 0.0055                         # a 60 mm fibre, 0.96 mm thick, bent ends


def fibre_mesh(name, material, bend):
    """Hooked-end wire along x."""
    a, h = L / 2, 0.0022 * bend
    pts = [(-a, 0, h), (-a + HOOK, 0, h), (-a + 2 * HOOK, 0, 0), (a - 2 * HOOK, 0, 0), (a - HOOK, 0, h), (a, 0, h)]
    curve = bpy.data.curves.new(name, "CURVE"); curve.dimensions = "3D"
    s = curve.splines.new("POLY"); s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    curve.bevel_depth, curve.bevel_resolution, curve.use_fill_caps = R_, 4, True
    item = bpy.data.objects.new(name, curve); scene.collection.objects.link(item)
    bpy.context.view_layer.update()
    mesh = bpy.data.meshes.new_from_object(item.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(item); mesh.materials.clear(); mesh.materials.append(material)
    for f in mesh.polygons: f.use_smooth = True
    return mesh


steel = Material("steel", Base_Color=(0.74, 0.76, 0.80), Metallic=1.0, Roughness=0.2)
steel.main.inputs['Roughness'].default_value = .13
shapes = [fibre_mesh(f"fibre{i}", steel.made, b) for i, b in enumerate((1, -1, 1.1))]

# --- the fall
bpy.ops.rigidbody.world_add(); world = scene.rigidbody_world
world.collection = bpy.data.collections.new("bodies"); SUB = 6
SLOW = 9.0                                                   # nine times slower than life
scene.render.fps = FPS; world.time_scale = 1.0
SCALE = 20.0                                                 # Bullet is happier with bigger things: 60 mm become 1.2 m
scene.gravity = (0, 0, -9.81 * SCALE / SLOW ** 2)
world.substeps_per_frame, world.solver_iterations = 24, 24
def body(item, kind, shape, friction=.5, bounce=.18):
    world.collection.objects.link(item) if item.name not in world.collection.objects else None
    bpy.context.view_layer.objects.active = item
    b = item.rigid_body; b.type, b.collision_shape, b.friction, b.restitution = kind, shape, friction, bounce
    b.use_margin, b.collision_margin = True, .002
    return b
floor_ = Material("floor", Base_Color=(0.0035, 0.0045, 0.007), IOR=1.42)
floor_.link(floor_.maths("MULTIPLY_ADD", floor_.noise(1.3, 5, .6), 0.09, 0.012), floor_.main.inputs["Roughness"])
f = plane("floor", 400, floor_.made); body(f, "PASSIVE", "BOX")
slab = box("slab", (0, 0, -1), (60, 60, 2), floor_.made); slab.hide_render = True
world.collection.objects.unlink(f); body(slab, "PASSIVE", "BOX")
N = 64; items = []
for i in range(N):
    wave = i / N
    p = Vector((random.gauss(0, 1.15), random.gauss(0.25, .55), .35 + 6.2 * wave ** 1.05 + random.uniform(0, .6)))
    item = bpy.data.objects.new(f"f{i}", random.choice(shapes)); item.scale = (SCALE,) * 3; item.location = p
    item.rotation_euler = (random.uniform(0, 6.28), random.gauss(0, .55), random.uniform(0, 6.28)); scene.collection.objects.link(item)
    b = body(item, "ACTIVE", "CONVEX_HULL"); b.mass, b.linear_damping, b.angular_damping = .02, .02, .08
    items.append(item)
last = max(frames) if len(frames) else 0
world.point_cache.frame_start, world.point_cache.frame_end = 1, last + 60

# --- light: two long lamps behind, a cold edge, and one that travels
rig = empty("rig")
def lamp(name, at, to, size, colour, power): m = glow(name, colour, power); return panel(name, at, Vector(to) - Vector(at), size, m, parent=rig), m
lamp("back", (-.5, 4.6, 6.4), (0, 0, .3), (12, .16), COOL, 95)      # thin and hard: one line of light along every wire, the rest stays dark
lamp("edge", (7.5, .8, 3.4), (0, 0, .3), (.12, 5), WHITE, 90)
lamp("left", (-7.0, .8, 3.0), (0, 0, .3), (.12, 5), (0.45, 0.65, 1.0), 70)
mover, _ = lamp("mover", (-6, -.9, 6.0), (0, 0, 0), (.14, 6), WHITE, 120)
cam = camera(lens=85, f=2.0, focus=9)
SX = 1.0

def animate(t, f):
    scene.frame_set(f + 40)                                  # the first fibres are already in the air
    u = (f - frames[0]) / FPS
    eye = Vector((0.7 - .22 * u, -5.4 + .22 * u, .78 + .03 * u)); at = Vector((0.05, .2, .46))
    look(cam, eye, at); cam.data.dof.focus_distance = (Vector((0.05, -.15, .3)) - eye).length
    cam.data.dof.aperture_fstop = .24
    mover.location.x = -5 + 4.0 * u

print("simulating"); tick = time.time()
for k in range(1, last + 42): scene.frame_set(k)
print(f"simulated {time.time() - tick:.1f}s", flush=True)
z = [i.matrix_world.translation.z for i in items]; print("heights at the end", round(min(z), 3), round(max(z), 3), "still in the air", sum(v > 1.2 for v in z))
_old = scene.frame_set
shoot(folder, frames, animate)
