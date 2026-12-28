# The hall at the end of every page

`hall.py` builds an empty, finished hall and renders it once with Blender's path tracer. Every group of lamps keeps its light in
a layer of its own. `develop.py` cleans these layers, writes the still picture with all lamps on, and packs the light of the
groups into two small pictures. The page adds them up again, so each step of the switching on is physically right.

```bash
pip install "bpy>=5" pillow numpy scipy
python hall.py wide out/wide 1 44        # about 12 minutes on 4 processor cores, far less on an RTX card
python develop.py out/wide wide
python hall.py tall out/tall 1 48
python develop.py out/tall tall
```

For a quick look, `python hall.py wide out/try 0.25 12` and `python develop.py out/try wide steps` write every step as a picture.

The curve from light to picture stands in `develop.py` and in `src/components/three/closing/lamps.ts`. Change both or neither.
The floor is meant to be flawless: no cracks and no stains, only soft clouds in the gloss and the arcs of the power trowel.
