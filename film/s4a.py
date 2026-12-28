"""
Scene 4, the narrow aisle: a low camera glides over the floor between high racks while a line of light checks how level it is.
    python s4a.py folder first last step width height spp
"""
from studio import *
import random

folder, frames, W, H, SPP = arguments()
start(W, H, SPP, threshold=0.03, bounces=(5, 4, 0, 2), clamp=6, world=((.10, .20, .42), .010))
random.seed(7)
A, D, BAY, LV, N, L = 1.35, 1.1, 2.8, 1.75, 22, 7            # half aisle, rack depth, bay, level, bays, levels
floor_ = Material("floor", Base_Color=(.010, .0125, .018), IOR=1.52)
place_ = floor_.where()
r = floor_.maths("MULTIPLY_ADD", floor_.noise(.8, 6, .62), .11, .012); r = floor_.maths("MULTIPLY_ADD", floor_.noise(9, 4, .6), .03, r)
floor_.link(r, floor_.main.inputs["Roughness"]); floor_.link(floor_.bump(floor_.noise(.5, 2), .0010), floor_.main.inputs["Normal"])
f = plane("floor", (40, 140), floor_.made); f.location.y = 50
steel = Material("steel", Base_Color=(.030, .055, .12), Roughness=.32, Metallic=.35).made
beam = Material("beam", Base_Color=(.05, .09, .17), Roughness=.35, Metallic=.3).made
wood = Material("wood", Base_Color=(.035, .034, .036), Roughness=.8).made
dark = Material("dark", Base_Color=(.006, .007, .010), Roughness=.8).made
loads = [Material(f"load{i}", Base_Color=c, Roughness=k, Coat_Weight=w, Coat_Roughness=.15).made for i, (c, k, w) in enumerate((((.040, .055, .085), .45, .6), ((.07, .10, .15), .35, .8), ((.018, .026, .045), .55, .3), ((.15, .17, .20), .30, 1.0), ((.075, .070, .066), .7, 0)))]
for s in (-1, 1):
    for i in range(N + 1):
        y = i * BAY - 1.5
        for d in (0, D): box("post", (s * (A + d), y, LV * L / 2), (.09, .09, LV * L), steel)
        box("foot", (s * A, y, .008), (.16, .15, .016), steel)
        for k in range(int(LV * L)): box("tie", (s * (A + D / 2), y, .5 + k), (D, .03, .03), steel)
        if i == N: continue
        for l in range(L):
            z = l * LV + .12
            if l:
                for d in (0, D): box("beam", (s * (A + d), y + BAY / 2, z - .07), (.05, BAY, .12), beam)
            for p in range(3):
                if random.random() < .12: continue
                yy, h = y + .5 + p * .9, random.uniform(.85, 1.4)
                for q in (-.36, 0, .36): box("block", (s * (A + D / 2), yy + q * .9, z + .04), (1.05, .10, .09), wood)
                box("deck", (s * (A + D / 2), yy, z + .10), (1.05, .80, .025), wood)
                box("load", (s * (A + D / 2 + random.uniform(-.02, .03)), yy, z + .115 + h / 2), (1.0, .76, h), random.choice(loads))
    box("side", (s * (A + D + .2), 30, 8), (.1, 110, 18), dark)
TOP = LV * L + 1.4
lamp = glow("lamp", (.72, .87, 1.0), 62)
for i in range(11): panel("lamp", (0, i * 5.6 + 2.4, TOP), (0, 0, -1), (.30, 4.2), lamp, up=(0, 1, 0), camera=True)
box("roof", (0, 30, TOP + 1), (40, 110, .1), dark); box("end", (0, N * BAY + 4, 8), (40, .2, 18), dark)
panel("door", (0, N * BAY + 3.8, 1.9), (0, -1, 0), (2.3, 3.8), glow("door", (.50, .74, 1.0), 1.5), camera=True)
# the scan: a thin line of light lying across the aisle, and the level edge it leaves on both sides
scan = panel("scan", (0, 9, .006), (0, 0, 1), (2 * A - .06, .014), glow("scan", (.80, .92, 1.0), 260), up=(0, 1, 0), camera=True)
wash = panel("wash", (0, 9, .05), (0, -1, .25), (2 * A - .1, .05), glow("wash", (.55, .78, 1.0), 26), camera=False)
apart = bpy.data.collections.new("not on the floor"); apart.objects.link(f); apart.collection_objects[0].light_linking.link_state = "EXCLUDE"
wash.light_linking.receiver_collection = apart               # it lights the racks; in the floor it would show as a second line
cam = camera(lens=27, f=5.6, focus=7)

def animate(t, f):
    u = f / FPS
    y = -2.2 + 1.55 * u + .10 * u * u
    look(cam, (.16 - .05 * u, y, .52), (.02, y + 10, .93)); cam.data.dof.focus_distance = 6.0
    line = 30.0 - 9.4 * u + .2 * u * u
    scan.location.y, wash.location.y = line, line + .02

shoot(folder, frames, animate, crisp=(scan, wash))
