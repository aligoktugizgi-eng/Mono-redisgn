# Workbench

A place to try libraries and look into the site with special tools. It has its own packages, and the site never loads anything from here.

```bash
cd lab
npm ci
npm start          # http://localhost:3222/lab/ with one example per library
```

| Command | What it does |
| --- | --- |
| `npm start` | Rapier, React Three Rapier, React Postprocessing, React Spring, Motion, Hairline and Astryx, one page each |
| `npm run check` | Opens all examples and says which ones run. Pictures land in `results/` |
| `npm run bits GlareHover` | Fetches one component of [React Bits](https://reactbits.dev) as an example. It is not kept in the project because of its licence |
| `npm run model` | Checks the site's models (glTF Validator) and lists what they weigh (glTF Transform) |
| `npm run frame` | Takes one 3D picture of the running site apart (Spector.js) |
| `npm run lighthouse /en/ phone` | Loading, accessibility, best practice, search |
| `npm run hallmark /en/` | Signs of a generated page |

The last three need the site: `npm run build && npm start` one folder up, or `BASE=http://…` for another address. `chrome.mjs` finds the
browser. React, three.js and React Three Fiber have the same versions as the site. Change them here when they change there.

A new example is one file in `examples/` that calls `show()` from `bench.tsx`. What a library is good for on this site, and what the site
uses instead today, is in `.claude/skills/monoblok-motion-design/references/toolkit.md`.
