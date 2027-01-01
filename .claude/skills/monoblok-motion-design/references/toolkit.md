# Toolkit

Every tool has one job. The look is decided by this skill and locked in `/DESIGN.md`. When a tool proposes another theme, font, colour or
layout, keep the weakness it found and drop the rest. Use one or two tools for a task, not all of them: reading a skill costs the owner's
allowance.

## Specialists for a second opinion

These are listed by name only. Load one when its job comes up. Those marked "typed" start only when the owner types their name.

| Job | Skill | How, and what to leave out |
| --- | --- | --- |
| Finding what looks generic | `hallmark` | `audit <target>` only. It stops after the report. Never `redesign`. The page checker is described below |
| Critique and polish of one section | `impeccable` | `critique`, `audit`, `polish` with their guides. Its program is not installed, so read the guides directly, as its text allows. Never `bolder`, `colorize`, `overdrive` or a new world |
| Order of several movements | `choreograph` | Timing and overlap. Its code is for Motion, so build it with GSAP |
| Motion that feels wrong | `improve-animations` | Findings with place, cause and repair |
| Hover, press, small details | `emil-design-eng` | Durations and curves for controls. Films keep our own values |
| Dragging, swiping, letting go | `gestures` | Speed after letting go, catching again, edges |
| Phone feel | `mobile-native` | Sticky hover, viewport height, tap flash |
| Things that jump while loading | `fix-layout-shift` | Cause first, then the repair |
| Extreme content | `break-ui` | Long names, no picture, 0 or 600 projects, Turkish and Arabic |
| Naming an effect | `animation-vocabulary` | When the owner describes a movement in their own words |
| Rules before a release | `web-design-guidelines` | Loads 104 rules from GitHub. Focus, forms, touch, wording |
| One rule looked up quickly | `ui-ux-pro-max` | `python3 scripts/search.py "touch target" --domain ux` from its folder. Never `--design-system`, colours or fonts |
| Arabic and right to left | `unslop` | Its guide on right to left. Never its picture step |
| React and Next.js speed | `vercel-react-best-practices` | Bundles, rendering, loading |
| Page changes | `vercel-react-view-transitions` | Reference. Ours are in `page-turn.ts` |
| A fault without a clear cause | `systematic-debugging` | Find the cause before changing code |
| Before saying "done" | `verification-before-completion` | Run it, read the result, then say it |
| Work over several days | `writing-plans` | A plan in small steps |
| A design that feels like a template | `design-taste-frontend` (typed) | Its critique only |
| A completely new page | `frontend-design` (typed) | First draft, inside our system |
| A film for an advert or a launch | `make-the-film` (typed) | How to work, look and deliver. The pictures come from our own 3D floor, never from a generator |
| Shorter answers | `caveman` (typed) | For the conversation, never for texts on the site |

How an API works: `gsap-*` and `threejs-*`, then Context7 for the newest manual.

## Servers

| Server | For | Note |
| --- | --- | --- |
| `playwright` | Walking through the site like a visitor | For repeated checks, scripts are faster and cheaper |
| `chrome-devtools` | Recording a slow moment, network, one element's styles | Start with the skill's `speed.mjs` |
| `context7` | Current manuals of GSAP, three.js, React Three Fiber, Next.js | Without a key, everybody behind one address shares a monthly amount, and in the cloud it is usually used up. The owner's own free key lifts that. Ask general questions, never about Monoblok |

`.claude/mcp/browser.mjs` finds the right browser on every computer. The server of 21st.dev is not connected: it needs the owner's own
free key. Its search is free, its AI drafts are not, so never use the drafts.

## Checks

| What | How |
| --- | --- |
| Every page, three languages, errors, pictures, sideways scrolling, accessibility | `npm test` with the site running (`tests/`) |
| Pictures and motion picture by picture | `scripts/look.mjs`, `scripts/every-page.mjs`, see `looking.md` |
| Frame times on a real graphics card, and the reason for a hitch | `scripts/speed.mjs`, `why.mjs`, `shaders.mjs`, see `looking.md` |
| Signs of a generated page | `npm run hallmark` in `lab/` |
| Loading, search, best practice | `npm run lighthouse` in `lab/` |
| One 3D picture, command by command | `npm run frame` in `lab/` (Spector.js) |
| A model file | `npm run model` in `lab/` (glTF Validator and glTF Transform), and `npx hullyeah-3d inspect` for holes and wasted triangles |
| How a model looks in good light, without a browser | `npm run render` in `lab/` (Jolteon) |
| WebP or AVIF for a picture | `npm run squoosh` in `lab/` |

## The workbench: `lab/`

A separate folder with its own packages, so that visitors download nothing of it. `npm ci && npm start` opens an example of each library
with the same versions of React and three.js as the site. Something moves into the site only when it beats what is there, in pictures and in
measured time.

| Library | Good for | What the site uses today |
| --- | --- | --- |
| Rapier, React Three Rapier | Many bodies that collide, piles, things that tear | Quartz grains were settled with it once, in `lab/`. Nothing on the site needs it live |
| React Postprocessing | Trying an effect in minutes | Own lens: blur, shutter, tone and 64 samples at rest |
| Motion, React Spring | Comparing a spring | GSAP and own springs. One animation engine is enough |
| React Bits | An idea for one effect | Rebuilt in our light. Licence: not for sale as a component |
| Hairline | Line drawings in isometric view | The drawing on MonoDizayn |
| Astryx | How a table or form behaves | Own components |
| Theatre.js | Finding a camera path by hand, with keys on a timeline. Copy the numbers into the site's own code | GSAP timelines. Its panel may not be shipped (AGPL), and it has not changed since August 2024 |

## Parts and models as text

| Tool | Job | Note |
| --- | --- | --- |
| Sculta, once Forma | Steel parts with real sizes: folds, welds, bolts. Written as text, so a change stays readable in Git (`assets/hero/cad/`) | `npm run part` in `lab/`. Its models may be used freely, its code (GPL) stays in the workbench |
| Hullyeah | Repairing and lightening a mesh, baking detail into a normal map | `npx hullyeah-3d` in `lab/` |
| BlendRelay | Working in the owner's open Blender: placing Poly Haven models, lights and cameras | On the owner's PC only |
| FreeCAD, over its server | A drawing with measures, STEP files for a workshop | On the owner's PC only |
| BoneDry | Skeletons and walking for characters | Nothing on this site has bones, so it has no job here |

## Models and materials

| Source | For | Licence |
| --- | --- | --- |
| Blender on the owner's PC (RTX 4070 Ti), or as Python module in the cloud | Models, baked surfaces, path traced pictures (`assets/floor/`, `assets/hero/`) | Pictures are ours |
| Poly Haven, `https://api.polyhaven.com/assets?type=textures` | Scanned concrete, HDRI for Blender | CC0 |
| ambientCG, `https://ambientcg.com/` | Scanned concrete, plaster, metal | CC0 |
| Poimandres Assets, npm `@pmndrs/assets` | A few materials and lights as packages | CC0 |

- There is no free scan of epoxy or quartz floors. Our own generator makes them. Close-up photographs of the owner's samples would be better.
- Scans serve detail: height, roughness, pores. Colour and light stay ours. Write the source and the name of a scan next to the script that
  uses it.
- HDRI belongs to reference pictures in Blender. On the site the lamps are calculated, which keeps their reflections sharp.

## Never

Paid services, picture or video generators (ElevenLabs, fal.ai), keys in the project, hooks of other skills, and a second art direction.
