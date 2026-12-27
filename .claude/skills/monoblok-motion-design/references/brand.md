# Brand

All values live in `src/app/globals.css`. Use the tokens. Tailwind's own colours are removed on purpose, so a class such as
`bg-blue-900` does nothing.

## Colour

| Token | Value | For |
| --- | --- | --- |
| `jet` | `#050505` | The page |
| `jet-soft`, `jet-raised` | `#0a0a0a`, `#0f0f0f` | Bands and surfaces, one step up each |
| `navy-1`, `navy-2`, `navy-3` | `#0a1628`, `#0f1c2e`, `#1a2740` | Chosen, hovered, pressed. The deep end of coloured resin |
| `line`, `line-strong` | `#1d1e20`, `#34363a` | Rules and joints |
| `control` | `#767a81` | Outlines of fields and buttons, 3:1 on every surface |
| `soft` | `#e9eaec` | Text, focus, current page, the one main button |
| `muted` | `#9c9fa5` | Second level of text |
| `error` | `#e3a3a3` | Only for errors |

- Navy appears only where something answers the visitor, or as light inside resin. Nobody should be able to say "the blue site".
- White is scarce, which is what makes the main button work. There is one filled button per view.
- In 3D the only colours are those of concrete, quartz, steel and resin. Light is warm white from the front and cool from behind.

## Type

- Archivo for Latin, with its width axis. IBM Plex Sans Arabic for Arabic. Two weights: normal and medium.
- Sizes: `text-display`, `text-h1`, `text-h2`, `text-h3`, `text-lead`, `text-body`, `text-small`. They grow with the window.
  Nothing is smaller than `text-small` (14 px).
- One `h1` per page and no level skipped. Headings are short, and stand on two or three lines.
- Reading text runs no wider than about 65 characters. Figures that change use `tabular-nums`.

## Spacing and shape

- Bands: `py-section`, or `py-section-tight` where two bands belong together. Page width `max-w-page` (82.5rem) with `px-gutter`.
- Edges are cut, not rounded: `rounded-cut` (2 px) for everything.
- Cards that belong together are one `slab`: a grid with joints of 3 px, like a floor that has been sawn. No separate cards with shadows.
- Depth comes from the next darker or lighter jet, a line, or real light. Never from a drop shadow.

## Photographs

- Real projects from monoblok.com.tr, darkened with `assets/photos/prepare.py` so that they sink into the page. Never pictures
  from a stock library or a generator.
- No text on busy parts of a picture. Where text must lie on one, darken the picture itself instead of laying a box under it.
- The lamp (`Lamp` in `marks.tsx`) may raise the exposure around the mouse. Black stays black under it.

## Words

- Say what the company does, for whom and with what result. No slogans that fit any builder.
- Turkish is the original. English and Arabic follow it, and a native speaker reads the Arabic.
- Short sentences, and no dashes as pauses. Names as the company writes them: MONOBLOK, MonoDizayn, X-COAT, RINOL.
- No totals, awards, clients or technical values that are not on monoblok.com.tr.
