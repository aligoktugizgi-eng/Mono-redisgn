Run from this folder with Blender's Python module (`pip install bpy numpy`):

```bash
python scene.py 1920 1080 48 -0.2 "$PWD/wide.png" 22 0      # desktop still
python scene.py 960 1440 40 0 "$PWD/tall.png" 24 -0.25      # phone still
SPP=384 python bake.py && python export.py                  # baked model, raw.glb
npx gltfpack -i raw.glb -o ../../public/models/aisle.glb -cc -vp 14 -vc 12 -kn -km
```

Then take the blue out of the stills, as the live scene does (`pip install numpy pillow`):

```bash
python grade.py wide.png ../../public/images/aisle-wide.webp
python grade.py tall.png ../../public/images/aisle-tall.webp
```

If you change the lens or shift, update `src/components/three/hero/framing.ts`. If you move or change a lamp,
the door or the gloss of the floor, update `src/components/three/hero/materials.ts`, which works out their reflections live.
