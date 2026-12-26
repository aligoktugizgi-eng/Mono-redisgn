- `textures.py` generates the concrete and quartz textures in `public/textures` (needs `numpy` and `pillow`).
- `render-still.mjs` captures the fallback picture from the live scene (needs `playwright-core` and `npm start` on port 3111). Save the result as `public/images/floor-layers.webp`.

Layer sizes, cut-backs and materials are in `src/components/three/floor/model.ts`. Texts are in `src/lib/floor-layers.ts`.
