# The hall at the top of the homepage

Racking, pallets, cartons, sacks, drums and pails are real geometry in Blender. Their light is worked out once by its path tracer and
stored in one picture. The website draws about a thousand flat pieces that carry this picture, cut out along their outlines.

| File | What it does |
| --- | --- |
| `sources.py` | Fetches the free models and scans (Poly Haven and ambientCG, all CC0) into `kit/`, which git leaves out |
| `kit.py` | Shapes, materials and printed labels. Every part is built twice: in full detail, and as a few flat patches |
| `cad/` | Steel parts drawn as text in Sculta. After a change, build the model again with `npm run part` in `lab/` |
| `parts.py` | One stretch of the aisle: four bays, 11.2 m, with everything that stands in them |
| `scene.py` | The hall around it with its lamps, and a camera to look at it |
| `bake.py` | Lays all patches on one sheet and bakes the light onto it |
| `sheet.py` | Takes the noise out and saves the sheet for the web |
| `model.py` | Writes the patches as a model |
| `in-blender.py` | Runs any of these scripts inside an installed Blender, on the graphics card |
| `stills.ts`, `render-stills.mjs` | The still pictures, which are frames of the live scene |

Run from this folder with Blender's Python module (`pip install bpy numpy pillow scipy`):

```bash
python sources.py                                          # once, 76 MB
python scene.py look look.png 960 16                       # Blender's own view, a minute
python bake.py full 4096 12                                # half an hour on four cores
python sheet.py full ../../public/textures/aisle.webp
python sheet.py full ../../public/textures/aisle-sm.webp 1536
python model.py full full/raw.glb
../../lab/node_modules/.bin/gltfpack -i full/raw.glb -o ../../public/models/aisle.glb -cc -noq -kn -kv
```

With a graphics card it takes minutes and can afford ten times the samples. An installed Blender 5.3 knows the card. It only needs
two more packages, for its Python 3.13, in a folder of their own:

```bash
uv pip install --python-version 3.13 --target blender-python --no-deps pillow scipy
PYTHONPATH=blender-python blender -b --python-use-system-env -P in-blender.py -- bake.py full 4096 128
```

Then draw the still pictures again, so the change from picture to live scene cannot be seen. Do the same after any change to
`src/components/three/hero` or `lens.ts`. One name draws one picture, and no name draws all of them:

```bash
npm ci --prefix lab
node assets/hero/render-stills.mjs aisle
```

What to know before changing anything:

- **The picture is baked from where the camera walks**, a few steps before each bay. Shine and shadow are right for a visitor in the
  middle of the aisle and wrong from the side.
- **One stretch is repeated** seven times on each side. The left side is mirrored and moved on by half a stretch, so no two bays face
  each other's twin.
- **The sheet stores the cube root of the light** divided by 3, so dark tones keep their steps. Its first row is at the bottom, as the
  graphics card counts.
- **Labels carry no readable names.** No real brand stands in this hall.
- Haze, lamps, floor, laser and dust are worked out live in `src/components/three/hero/materials.ts`. The concrete of the floor is a
  scan, see `../hall/ground.py`. If you move or change a lamp or the door, change `lamps` and `door` there and the lamps in `scene.py`.
- The end wall on the contact page, its door and the yard outside are drawn live too, and cut the baked aisle short.
