# Monoblok website

Next.js 15 (App Router), TypeScript, Tailwind CSS 4, GSAP, Lenis and three.js.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

- `/` Turkish, `/en/` English, `/ar/` Arabic (right to left). Paths match the current monoblok.com.tr. Only the page of
  the brands is new.
- 28 pages per language: home, about, expertise with seven pages, MonoDizayn, references, distributors with thirteen
  product lines, brands, contact. `sitemap.ts` lists them all from `src/lib/routes.ts`.
- A wrong address is answered with status 404 in its own language, see `next.config.ts`.
- `/en/design-system/` shows every token and component. Search engines are told to leave it out.

```bash
npm run build && npm test      # every page and what visitors do, as a phone and as a laptop
```

The tests (`tests/`) use the Chrome on your computer, start the finished site themselves and take about two minutes. The look
is locked in `DESIGN.md`. `lab/` is a workbench with its own packages for trying libraries: nothing there reaches the site.

| Where | What |
| --- | --- |
| `src/app/globals.css` | Design tokens: colour, type, spacing |
| `src/components/ui` | Button, Card, Slab, Section, fields |
| `src/components/layout` | Navbar, mobile menu, footer, page hero |
| `src/components/pages` | One file per kind of page |
| `src/components/sections` | What the pages are made of |
| `src/components/references` | Search, filters, list and sheets of the projects |
| `src/components/contact` | Enquiry form |
| `src/components/motion` | Smooth scrolling and scroll entrances |
| `src/content` | Texts of each page and the list of projects, in three languages |
| `src/lib/dictionary.ts` | Menus, footer, home page and what pages share, in three languages |
| `src/lib/partners.ts` | The thirteen product lines |
| `src/lib/floor-systems.ts` | Text of the four floor systems |
| `src/lib/routes.ts` | All URLs and menus |
| `src/components/layout/logo.tsx` | The official white logo |
| `src/components/three/hero` | Live 3D hero |
| `src/components/three/floor` | Interactive floor systems |
| `src/components/three/bench` | Elastic ring to pick up, stretch and drop |
| `src/components/three/cutaway` | The cut-open building on the home page |
| `src/components/three/plan` | The floor plan of all projects |
| `src/components/three/marking` | The floor that a page's main statement is painted on |
| `src/components/three/closing` | The finished hall at the end of every page |
| `assets` | How the 3D models, the light in them and the pictures are made. Each folder says how to run it |

## Content

All texts, figures, names, logos and photographs come from monoblok.com.tr as it was on 27 December 2026. Do not add
achievements, clients or technical values without a source there. What is ours: the titles and hints that explain the
interactive parts, the 3D pictures, and most of the Arabic, which a native speaker should read once.

`src/content/projects.json` holds the 602 entries of the Turkish references page, in its order. One row per project:

```
[number, name, district, city, area in m² (0 = not given), category, system (if the name says so), 1 if ongoing]
```

- The categories are not on the old site. They were sorted by hand from the names, see `src/lib/projects.ts`.
- Spelling mistakes in names were corrected. Entries that appear twice were kept.
- No total is shown for the areas, because of those doubles.

To add a project, append a row. Search, filters, the plan and the figures at the top follow. Then render the still picture
of the plan again (`node assets/plan/render-stills.mjs`).

Photographs were darkened to fit the site with `assets/photos/prepare.py`. Its list says which original became which file. It
starts from the lossless files that monoblok.com.tr keeps beside its smaller ones, and gives large and dense screens half as
many pixels again per side, with the fine contrast that such a change of size costs. Nothing is invented in them.

`npm run build` first makes every picture in several widths, and a card with the logo for links shared in messages
(`assets/pictures.mjs`, sizes and cards in `src/lib/pictures.json`). Nothing is converted while visitors wait. A new picture
only has to be put into `public/images` or `public/photos`.

## Enquiry form

The form on the contact page needs an address to send to. Set it before building:

```bash
NEXT_PUBLIC_ENQUIRY_URL=https://example.com/enquiries
```

It gets a `POST` with JSON: `name`, `email`, `phone`, `subject`, `message`. Any answer with a status of 200 to 299 counts as
sent, and the visitor is told so. After anything else the form keeps the text, says that it was not sent, and names e-mail and phone.

Without this address the form does not pretend: it prepares an e-mail to info@monoblok.com.tr that visitors send from their own
mail program, or copy. Buttons across the site lead to the form with `?about=<page>` or `?project=<number>`, which fills in the
subject. The old site has no privacy notice. Add one before the form sends by itself, as it collects personal data.

## References

`explorer.tsx` keeps search, filters, sorting and the open project in the address, so every view can be shared and the back
button works. `use-explorer.ts` reads and writes it.

Above the list lies a plan with every listed floor to scale, grouped by kind of site. `src/lib/floor-plan.ts` works out where
each slab goes. The visitor flies into a group, and a tap on a slab opens its project. Where 3D cannot run, a still picture
stands there and the list does the same work.

## Two pictures and a line

`compare.tsx` lays two pictures from one camera over each other: the aisle before and after levelling or renewal, and on the
MonoDizayn page a technical drawing and the floor it describes. The line between them moves by mouse, touch and arrow keys.
The drawing is worked out from the 3D model's own measurements (`assets/floor/drawing.ts`), so both match to the pixel.

## Motion

`page-motion.tsx` loads after the page is interactive. It runs Lenis, ScrollTrigger and all tweens on GSAP's clock.
Server components only mark what should move:

```tsx
<Reveal>
  <h2 data-reveal="lines">Heading, line by line</h2>
  <p data-reveal>Light passes over it</p>
</Reveal>
```

What something is decides how it arrives (`entrances.ts`): light passes over texts and lists, rows slide out from under their
line, joined cards come as one slab whose joints are sawn, figures roll into place. `marks.tsx` lists all marks.

Touch screens keep their native scrolling. With reduced motion, or without scripts, everything is simply there.

`page-turn.ts` changes pages with the browser's own View Transitions: a deeper page is laid over the last one, going back
up lifts it off. A link with `data-turn="grow"` in the floor viewer lets the model grow into the next page's picture. From a
scene of the expertise film, `data-turn="match"` leads to the page that opens with the same picture: the words leave, the
camera comes to rest, and only new words arrive.

## Floor systems

`FloorViewer` shows Monoblok's four systems: coating, X-COAT, polishing and floor concrete. The scene loads
while the opening film is being watched, on phones after the first scroll. It turns by mouse, touch and arrow keys, and a vertical swipe still scrolls the page.
The studio's lights swing with the mouse, and a small lamp follows it over the layers.
Picking a sealed top layer lets a few drops of water fall on it, which stand there in beads.
Held for a moment, a layer comes along with the hand. Heavy ones follow more slowly, and neighbours give way (`lift.ts`). Let
go, it swings back to its place, or drops if the floor is assembled. Pinching, two buttons and the keys + and - zoom.
With reduced motion it stays interactive, but the camera does not travel. How the model is made: `assets/floor/README.md`.

## Things to pick up

On the home page an elastic ring lies on a floor. Fingers or the mouse pick it up, stretch and throw it, and a button does
the same for the keyboard. One of the four systems is the floor. The physics is our own (`world.ts`, `rubber.ts`). The ring is built from small tetrahedra that resist stretching a
little and losing volume a lot, so whatever is pulled long gets thin. Lying on the floor it creeps back into its round
shape (`recall`), so it never stays kinked. Beside the ring, a finger scrolls the page. The still picture comes from
`node assets/bench/render-stills.mjs`.

## Statements on the floor

The main statement of a page is painted on a concrete floor, and scrolling takes a lamp down over it, the way a finished floor
is looked over with a light held close. `<Statement finish="poured">` gives it the floor the page is about: `finishes.ts` has
worn, trowelled, poured, sealed, polished, levelled and battered. The words stay ordinary text for reading, selecting and
screen readers, and are simply white where 3D cannot run. `assets/marking` makes the surface.

## The end of every page

Behind the last call to action lies a finished hall at night. Its lamps go on bay by bay from the far end as it scrolls into
view, and off again on the way back. It is one path-traced picture whose light is stored apart for every group of lamps
(`assets/closing`). `lamps.ts` adds the groups up in a small shader of its own, without three.js, because this is on all pages.
Without WebGL or with reduced motion the picture with all lamps on stands there.

## The cut-open building

The four kinds of site on the home page are storeys of one building. Scrolling moves the window down through it, past the
sawn edges of the floors between them. `halls.ts` holds where the horizon and the floor are in each photograph. With that
one picture is enough to look into the hall from any height (`storeys.ts`). Photographs are never stretched, and nothing here
reacts to the hand. Without 3D the same page shows the plain photographs. `assets/cutaway/cut.py` makes the sawn edge.

## Films of the floor

The expertise page and each system's page are films that the visitor plays by scrolling. `film-scenes.tsx` has their parts
on the page, `plots.ts` what happens in them, and `story.ts` plays them.

On the expertise page one floor turns into all four systems: the old floor is taken back from the top, the next one is
laid on the same slab. Every scene rests on the picture that system's own page opens with.

A system's page opens on the finished floor close up, runs back to what was there before, and lays the floor again layer by
layer, each one with its text. At the end the layers part, and the model can be turned by hand.

Every moment follows from the scroll position alone, so a film plays forwards, backwards and from anywhere. The page marks
its scenes with `data-scene`, and `follow.ts` tells the film which one is in the window. Texts keep step through the CSS
variable `--away`, and so does the laser's mark on the levelling staff at the edge, whose graduations are links to the scenes.
Only the drops of water on a finished, sealed floor take their own time.

`film.tsx` runs these films and the hero alike, with the same rules for slow devices. Where 3D cannot run, or visitors
prefer less motion, a still picture of each scene takes its place. The same pictures stand in for whoever scrolls, or comes
back to the middle of the page, before the film has loaded.

## What shines mirrors a real hall

The glossy layers, the ring and its floor mirror one hall with roof, trusses, racks and dock doors. Blender traced its light
once (`assets/hall/hall.py`), and the shaders look into that picture from wherever they are. Its long lights are worked out
exactly on top (`studio.ts`), so they stay sharp at any size. The stone in the concrete was scanned: see `assets/floor/README.md`.

## 3D hero

`HeroStage` draws over the still picture in `public/images`, and only after the page has loaded. The racks and everything on
them are a real scene in Blender, down to pallets, stretch film and labels. Its light is traced once and laid on a thousand flat
pieces, all from one picture (`public/textures/aisle.webp`), so the hall costs a phone hardly more than a photograph.
A levelling laser runs down the aisle and the lamps rise behind it. Scrolling then takes the camera down to the floor, into
the next section.
The contact page shows the same hall from its other end (`dock.ts`): the dock door rolls up, and daylight runs down the floor.
On the pages for levelling, testing and maintenance, a laser goes down the same aisle and leaves the floor level, measured or
renewed (`upkeep.ts`). The reflection of the lamps shows the difference.
Visitors keep the still picture if they prefer reduced motion, save data, have little memory, lack WebGL 2 or get slow frames.
All 3D pictures go through one lens, `lens.ts`: focus, glow, grain, and a shutter that smears what a fast camera passes.
Where nothing moves any more, the floor viewer and the ring go on with the picture (`refine`): 64 exposures add up, each
seen through another spot of the lens and a fraction of a pixel to the side. Blur then falls behind outlines as in a real
camera, and edges come out clean. After that nothing is drawn until something moves again.
`pace.ts` finds the sharpest picture each device can draw in time: more pixels while frames come on time, fewer when not.
Drawing stops a while after the last movement and when the hero is off screen.
`settle.ts` gets a scene ready without stopping the page: pictures are unpacked beside it and handed to the graphics card one
per frame, and shaders are built a few at a time and each asked for once before the first picture.

How the model and the stills are made: `assets/hero/README.md`.

## Tools for Claude Code

All of them are free, and none needs an account.

- `.claude/skills/monoblok-motion-design`: our own rules for look, motion and 3D, with two scripts that take pictures of the
  site and check every page.
- `.claude/skills/threejs-*`: how-to notes for three.js, from [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills) (MIT).
- `.claude/skills/gsap-*`: the official notes for GSAP.
- `.claude/skills/graphify`: a map of the code, see `CLAUDE.md`.
- `.mcp.json`: Google's Chrome DevTools server, which opens the site in a browser, clicks, takes pictures and measures speed.
  Its reports to Google are off. It expects Chrome where cloud sessions have it. Elsewhere set `CHROME_PATH` to your own.
