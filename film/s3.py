"""
Scene 3, engineering: the finished floor comes apart while the camera travels round it ("open"), and locks together again ("close").
    python s3.py open|close folder first last step width height spp
"""
import sys
mode = sys.argv.pop(1)
from studio import *
from system import *
import cut

folder, frames, W, H, SPP = arguments()
start(W, H, SPP, threshold=0.03, bounces=(8, 4, 7, 2), clamp=6)
look_ = materials()
root, layers = floor(look_, crumbs=False)
earth = ground(rough=0.16, colour=(.0020, .0028, .0048), ior=1.13, waves=(0.0006, .8, 2), size=400)
rig = empty("rig")
tubes = []
for i, (deg, w) in enumerate(((-34, .17), (-6, .24), (21, .17), (47, .20))):      # long lamps over the model, turned round it as one
    a, r = math.radians(deg), 6.0
    m = glow(f"tube{i}", WHITE, 16); item = panel(f"tube{i}", (r * math.sin(a), 24.0, .3 + r * math.cos(a) * .92), (-math.sin(a), 0, -math.cos(a)), (w, 60), m, up=(0, 1, 0), parent=rig); tubes.append((item, m))
panel("rim", (5.4, 3.4, 2.4), (-1, -.62, -.22), (1.0, 3.0), glow("rim", (.45, .66, 1.0), 9), parent=rig)
panel("rimleft", (-5.4, 3.4, 2.4), (1, -.62, -.22), (1.0, 3.0), glow("rimleft", (.45, .66, 1.0), 9), parent=rig)
panel("front", (3.4, -5.2, 2.5), (-.55, 1, -.36), (1.3, .9), glow("front", WHITE, 11), parent=rig)
panel("low", (-3.8, -4.4, 1.0), (.75, 1, -.08), (.7, 1.4), glow("low", WHITE, 9), parent=rig)
flash = glow("flash", WHITE, 0); sweep = panel("flash", (0, 24, 6.2), (0, 0, -1), (.5, 60), flash, up=(0, 1, 0), parent=rig)
cam = camera(lens=62, f=5.6, focus=7)
# The lamps show in the floor itself, never in the ground: that stays jet black, with a breath of night blue far behind.
shine_only([o for o in bpy.data.objects if o.parent == rig], [o for o in bpy.data.objects if o.type == "MESH" and o != earth and o.parent != rig])
behind = empty("behind"); haze(behind)
LIFT = {"primer": .40, "coating": .80, "topcoat": 1.24}
TWIST = {"primer": math.radians(8), "coating": math.radians(-11), "topcoat": math.radians(17)}      # apart, every layer also turns on its own
A, B = cut.span(mode)

def settle(t, t0, fall):
    """Comes down, touches, gives a hair, and rests: 1 = apart, 0 = locked."""
    u = (t - (t0 - fall)) / fall
    if u <= 0: return 1.0
    if u < 1: return 1 - u * u * (3 - 2 * u) if u < .5 else (1 - u) ** 1.7 * .5 / (.5 ** 1.7)
    return 0.0

def animate(t, f):
    u = f / FPS                                              # seconds into this shot
    if mode == "open":
        for i, name in enumerate(("topcoat", "coating", "primer")):
            go = smoother(.30 + .16 * i, 2.55 + .22 * i, u)
            drift = .012 * math.sin(1.3 * u + i) * go
            layers[name].location.z = REST[name] + LIFT[name] * go + drift
            layers[name].rotation_euler.z = TWIST[name] * smoother(.55 + .16 * i, 3.1 + .1 * i, u)
        k = smoother(0, 3.6, u) * .8 + .2 * u / 3.4
        az, el, dist, z = mix(.20, .66, k), mix(.17, .27, k), mix(6.6, 10.0, smoother(0, 2.9, u)), mix(.40, .93, smoother(.1, 2.8, u))
        rig.rotation_euler.z = az + mix(-.34, .16, u / 3.4)
        strength(flash, 0)
    else:
        s = A + u
        for name, land, fall in zip(("primer", "coating", "topcoat"), cut.LOCKS, (.85, 1.05, 1.25)):
            layers[name].location.z = REST[name] + LIFT[name] * settle(s, land, fall)
            layers[name].rotation_euler.z = TWIST[name] * (1 - smoother(land - fall - .15, land - .10, s))      # straight just before it touches
        k = u / (B - A)
        az, el, dist, z = mix(.86, .50, smoother(-.2, 1.25, k)), mix(.30, .185, smoother(0, 1, k)), mix(10.0, 6.4, smoother(0, .92, k)), mix(.93, .38, smoother(.05, .78, k))
        rig.rotation_euler.z = az + mix(.20, -.10, k)
        since = s - cut.LOCKS[-1]                            # the finished floor answers with one bar of light
        strength(flash, 34 * smooth(0, .12, since) * (1 - smooth(.62, 1.0, since)))
        sweep.location.x = mix(-3.6, 3.8, clamp(since / .85))
    behind.rotation_euler.z = az
    eye = orbit((.02, 0, z), az, el, dist); look(cam, eye, (.02, 0, z)); cam.data.dof.focus_distance = dist - .75

shoot(folder, frames, animate)
