# Floor model

Everything in the 3D floor is made by the scripts in this folder. Run them from here, in this order:

```bash
pip install numpy scipy pillow
python textures.py     # public/textures, and fracture.npz for the next step. Four minutes
python model.py        # raw.glb
npx gltfpack -i raw.glb -o ../../public/models/floor.glb -cc -mi -km -kv -vp 14 -vtf -vn 10
```

`python textures.py 1.5 ../../public/textures coating` draws only the pictures of the coating: its cut edge and the quartz
that lies under the clear resin.

No grain of that quartz was placed by hand. `npm run quartz` in lab/ throws 7,220 crushed crystals into a tile without edges
and lets Rapier, a physics engine, move them until they lie still. That takes a minute and gives `quartz.json`. `textures.py`
draws the bed from above, with the slope of every face and the shade between the grains. `model.py` sets the same grains as
solid stones on the open step, each exactly on its own picture.

The stone in the concrete is real. `textures.py` fetches these scans on its first run, all CC0, which means free for any use:
"granular concrete" from Poly Haven, and Granite001A, 002A, 005A, 006A, Marble006, Marble012 and Rock050 from ambientCG. It
grades every pebble, sets it into the slab, and sands, polishes or trowels the surface the way the real floor is finished.
The creases of the sheet under the concrete come from Foil003, also from ambientCG. `foil` in place of `coating` in the command
above draws only them.

What the glossy layers mirror is a hall that Blender's path tracer lit once. `../hall/ground.py` makes its floor from the
same scan, and the floor of the hall at the top of the pages with it:

```bash
pip install bpy
python ../hall/ground.py
python ../hall/hall.py ../../public/textures/hall 28 64
```

Do not add `-kn` to gltfpack: named nodes switch off the instancing that quartz, fibres and crumbs need.

`render-stills.mjs` then renders the still pictures, the material samples and the scenes of the product pages from the
live code:

```bash
cd ../.. && npm ci --prefix lab && node assets/floor/render-stills.mjs
```

Run it again whenever the model, its materials or a camera shot change. The page fades from the still to the live
scene, so the two must match. `viewer`, `film`, `apart` or `hall` after the command renders only that part.

`drawing.ts` draws the coating system as a technical drawing, from the same measurements and the same camera as the picture
of the floor beside it. `apart` renders both, and prints where the names of the layers go.

`reference.py` draws the same model, light and camera with Blender's path tracer. It is the picture the live
materials and lights are measured against.

| Where (`src/components/three/floor`) | What |
| --- | --- |
| `systems.ts` | The four systems: layers, heights, materials, camera shots |
| `model.ts` | Builds the model and changes it from one system to another |
| `materials.ts`, `studio.ts` | Materials, the polished floor under the model, and what they all reflect: the picture of the hall, with its long lights and the lamps worked out exactly |
| `glass.ts` | What lies behind the clear top coat, drawn first so that the plate can bend it |
| `../lens.ts` | What a camera adds: focus, glow, a shutter, film tones, grain |
| `rig.ts` | The camera, and what hands do to it: turn, zoom, pick up |
| `lift.ts` | Layers in the hand: how they follow, push each other, swing back and drop |
| `hand.ts` | A small lamp that follows the mouse or finger over the model, and what a ray hits |
| `drops.ts` | Water that beads on a sealed surface, with its mirror image in the coat |
| `director.ts` | GSAP timelines in the viewer: entrance, layer picks, system changes |
| `story.ts` | The machine that plays a film of the floor as the page scrolls: camera, focus, light |
| `plots.ts` | What happens in the films, those of the product pages and the one of all systems: camera shots, and what is laid when |

Texts are in `src/lib/floor-systems.ts`. Facts in them come from monoblok.com.tr.

The epoxy layer is clear resin on a bed of quartz. `materials.ts` follows the view into the resin, down to the grains, so they
shift against the surface when the model turns. The top coat is glass: rays enter, bounce off its walls and leave again.
Weak devices get the same look without the second picture that `glass.ts` needs.
