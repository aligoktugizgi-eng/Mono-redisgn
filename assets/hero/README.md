The aisle of the hero. Run from this folder with Blender's Python module (`pip install bpy numpy`):

```bash
SPP=384 python bake.py && python export.py                  # model with its light baked in, raw.glb
npx gltfpack -i raw.glb -o ../../public/models/aisle.glb -cc -vp 14 -vc 12 -kn -km
python scene.py 1920 1080 48 -0.2 "$PWD/wide.png" 22 0      # optional: Blender's own view, to compare with
```

The still pictures are frames of the live scene, so the change from one to the other cannot be seen. Render them again
after any change to `src/components/three/hero` or `lens.ts`:

```bash
npm ci --prefix lab
node assets/hero/render-stills.mjs
```

Only the racks and goods come from Blender. Haze, lamps, floor, laser and dust are worked out live in
`src/components/three/hero/materials.ts`. The concrete of the floor is a scan, see `../hall/ground.py`. If you move or change a lamp or the door, update `lamps` and `door` there.
The end wall on the contact page, its door and the yard outside are drawn there too, and cut the baked aisle short.
