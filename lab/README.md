# Workbench

A place to try libraries and look into the site with special tools. It has its own packages, and the site never loads anything from here.

```bash
cd lab
npm ci
npm start          # http://localhost:3222/lab/ with one example per library
```

| Command | What it does |
| --- | --- |
| `npm start` | Rapier, React Three Rapier, React Postprocessing, React Spring, Motion, Theatre.js, Hairline and Astryx, one page each |
| `npm run check` | Opens all examples and says which ones run. Pictures land in `results/` |
| `npm run bits GlareHover` | Fetches one component of [React Bits](https://reactbits.dev) as an example. It is not kept in the project because of its licence |
| `npm run part ../assets/hero/cad/guard.sculta` | Builds a part drawn as text ([Sculta](https://github.com/wrong-nebula/forma), once Forma), checks it, and draws it |
| `npm run quartz` | Drops 7,220 grains of quartz with real physics (Rapier) and writes down where they come to rest, for the epoxy layer of the 3D floor |
| `npm run model` | Checks the site's models (glTF Validator) and lists what they weigh (glTF Transform) |
| `npm run render ../public/models/floor.glb` | A picture of a model without a browser (Jolteon, in `vendor/`) |
| `npx hullyeah-3d inspect ../public/models/floor.glb` | Holes, doubled points and wasted triangles of a mesh. It also makes lighter copies |
| `npm run squoosh ../public/photos/akasya.webp` | Weighs WebP against AVIF for one picture, with the codecs of [Squoosh](https://squoosh.app) |
| `npm run frame` | Takes one 3D picture of the running site apart (Spector.js) |
| `npm run lighthouse /en/ phone` | Loading, accessibility, best practice, search |
| `npm run hallmark /en/` | Signs of a generated page |

`frame`, `lighthouse` and `hallmark` need the site: `npm run build && npm start` one folder up, or `BASE=http://…` for another address. `chrome.mjs` finds the
browser. React, three.js and React Three Fiber have the same versions as the site. Change them here when they change there.

A new example is one file in `examples/` that calls `show()` from `bench.tsx`. What a library is good for on this site, and what the site
uses instead today, is in `.claude/skills/monoblok-motion-design/references/toolkit.md`.
