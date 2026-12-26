# Monoblok website

Next.js 15 (App Router), TypeScript, Tailwind CSS 4 and Framer Motion.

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
| `src/lib/dictionary.ts` | All text, in three languages |
| `src/lib/routes.ts` | All URLs and menus |
| `src/components/layout/logo.tsx` | The official white logo |
| `src/components/three/hero` | Live 3D hero |
| `src/components/three/floor` | Interactive floor cross-section |

## Floor cross-section

`FloorViewer` loads its scene after the first scroll, close to the section. It rotates by mouse, touch and arrow keys.
A vertical swipe on a phone still scrolls the page. The same rules as the hero decide who sees the still picture.

## 3D hero

`HeroStage` draws over the still picture in `public/images`, and only after the page has loaded.
Visitors keep the still picture if they prefer reduced motion, save data, have little memory, lack WebGL 2 or get slow frames.
Drawing stops when nothing moves and when the hero is off screen.

`public/models/aisle.glb` and the stills come from one Blender scene in `assets/hero`, which is why they line up.
