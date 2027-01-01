# The floor that is coated on the homepage

Bare concrete in the finished hall, and epoxy that runs in over it while the page is scrolled. What only a path tracer gets
right is rendered once in Blender. The liquid is worked out live, so it is sharp on every screen and follows the scrolling.

| File | What it does |
| --- | --- |
| `scene.py` | Renders the bare concrete, the hall in the mirror of a level coat, the light on the floor, and where floor is to be seen |
| `develop.py` | Turns the renders into `public/textures/pour-*.avif`. They hold light, not pictures |
| `still.ts`, `render-still.mjs` | The pictures for visitors without the live scene, drawn by the same shader |

On the graphics card of a Windows PC with Blender 5.3, from the folder of the project:

```bash
blender -b -P assets/pour/scene.py -- wide bare out/pour 1 400
```

Do the same for `mirror`, `light` and `floor`, then for `tall`. `light` and `floor` can be half the size with 64 samples. Then
`develop.py` and `render-still.mjs`. The cameras stand in `scene.py` and once more in `src/components/three/pour/coat.ts`.
