"""Scene 5, the finished floor on black. One render, 28 light strips in an arch, each on its own layer."""
from studio import *
from system import *
from groups import *

out, _, W, H, SPP = arguments()
start(W, H, SPP, bounces=(12, 6, 10, 2), clamp=8)
look_ = materials()
root, layers = floor(look_, crumbs=False)
ground(rough=0.12, waves=(0.0006, .8, 2))
cam = camera(lens=70, f=9, focus=7)
AZ = .60
eye = orbit((0.05, 0, .36), AZ, .23, 8.2)
look(cam, eye, (0.05, 0, .36)); cam.data.dof.focus_distance = 7.0
rig = empty("rig"); rig.rotation_euler = (0, 0, AZ)
N = 28; groups = {}
for i in range(N):
    a = math.radians(-88 + 176 * i / (N - 1)); r = 6.2           # an arch from left to right, tubes running away from the camera
    p = (r * math.sin(a), 3.0, .3 + r * math.cos(a) * .92)
    m = glow(f"s{i:02d}", WHITE, 10)
    groups[f"s{i:02d}"] = [panel(f"s{i:02d}", p, (-math.sin(a), 0, -math.cos(a)), (r * math.pi / N * .98, 22), m, up=(0, 1, 0), parent=rig)]
m = glow("rim", COOL, 12); groups["rim"] = [panel("rim", (5.6, 3.6, 2.2), (-1, -.62, -.2), (1.4, 3.2), m, parent=rig)]
m = glow("rimleft", COOL, 12); groups["rimleft"] = [panel("rimleft", (-5.6, 3.6, 2.2), (1, -.62, -.2), (1.4, 3.2), m, parent=rig)]
m = glow("front", WHITE, 6); groups["front"] = [panel("front", (2.4, -6.2, 1.2), (-.35, 1, -.1), (1.6, 1.2), m, parent=rig)]
grouped(groups)
shoot_groups(out, W, H, SPP)
