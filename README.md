# Monoblok website

Next.js 15 (App Router), TypeScript, Tailwind CSS 4, GSAP, Lenis and three.js.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

- `/` Turkish, `/en/` English, `/ar/` Arabic (right to left). Paths match the current monoblok.com.tr.
- `/en/design-system/` shows every token and component.

| Where | What |
| --- | --- |
| `src/app/globals.css` | Design tokens: colour, type, spacing |
| `src/components/ui` | Button, Card, Slab, Section, fields |
| `src/components/layout` | Navbar, mobile menu, footer, page hero |
| `src/components/motion` | Smooth scrolling and scroll entrances |
| `src/lib/dictionary.ts` | All text, in three languages |
| `src/lib/floor-systems.ts` | Text of the four floor systems |
| `src/lib/routes.ts` | All URLs and menus |
| `src/components/layout/logo.tsx` | The official white logo |
| `src/components/three/hero` | Live 3D hero |
| `src/components/three/floor` | Interactive floor systems |

## Motion

`page-motion.tsx` loads after the page is interactive. It runs Lenis, ScrollTrigger and all tweens on GSAP's clock.
Server components only mark what should move:

```tsx
<Reveal>
  <h2 data-reveal="lines">Heading, line by line</h2>
  <p data-reveal>Rises and fades</p>
</Reveal>
```

Touch screens keep their native scrolling. With reduced motion, or without scripts, everything is simply there.

`page-turn.ts` changes pages with the browser's own View Transitions: a deeper page is laid over the last one, going back
up lifts it off. A link with `data-turn="grow"` in the floor viewer lets the model grow into the next page's picture. From a
scene of the expertise film, `data-turn="match"` leads to the page that opens with the same picture: the words leave, the
camera comes to rest, and only new words arrive.

## Floor systems

`FloorViewer` shows Monoblok's four systems: coating, X-COAT, polishing and floor concrete. The scene loads after the
first scroll, close to the section. It turns by mouse, touch and arrow keys, and a vertical swipe still scrolls the page.
The studio's lights swing with the mouse, and a small lamp follows it over the layers.
Picking a sealed top layer lets a few drops of water fall on it, which stand there in beads.
With reduced motion it stays interactive, but the camera does not travel. How the model is made: `assets/floor/README.md`.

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

## 3D hero

`HeroStage` draws over the still picture in `public/images`, and only after the page has loaded. A levelling laser runs
down the aisle and the lamps rise behind it. Scrolling then takes the camera down to the floor, into the next section.
The contact page shows the same hall from its other end (`dock.ts`): the dock door rolls up, and daylight runs down the floor.
On the pages for levelling, testing and maintenance, a laser goes down the same aisle and leaves the floor level, measured or
renewed (`upkeep.ts`). The reflection of the lamps shows the difference.
Visitors keep the still picture if they prefer reduced motion, save data, have little memory, lack WebGL 2 or get slow frames.
All 3D pictures go through one lens, `lens.ts`: focus, glow, grain, and a shutter that smears what a fast camera passes.
`pace.ts` finds the sharpest picture each device can draw in time: more pixels while frames come on time, fewer when not.
Drawing stops a while after the last movement and when the hero is off screen.

How the model and the stills are made: `assets/hero/README.md`.
