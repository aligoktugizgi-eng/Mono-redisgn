# Looking at the result

Code that looks right says nothing about a picture. Take pictures, open them, and describe what is there before deciding what to do.

## Start the site

Look at the built site, not at the development server, which is slower and reports errors of its own:

```bash
npm run build && npm start          # http://localhost:3000
```

## Take pictures

The scripts use Playwright, which cloud sessions already have. Motion in them runs evenly even without a graphics card.

```bash
cd .claude/skills/monoblok-motion-design/scripts
node look.mjs /en/ --at "#floor-system" --out /tmp/floors                                   # a section at rest
node look.mjs /en/ --at "[data-reveal=slab]" --frames 0,14,30,60,110 --out /tmp/slab      # how it arrives
node look.mjs /en/ --at "[data-floor-panel]" --live --frames 260 --out /tmp/floor3d          # with 3D
node look.mjs / --size 390x844 --touch --out /tmp/phone                               # a phone
node every-page.mjs /en/                                                              # errors on every page
```

- `BASE=http://localhost:3111` points them at another address.
- The still pictures of the 3D scenes come from `node assets/<scene>/render-stills.mjs`. Render them again after changing a scene,
  because they stand in for it on weak devices.
- Speed and accessibility: the `chrome-devtools` server in `.mcp.json` has a Lighthouse audit and performance traces.

## Judge them

1. Look at the picture small, about the size of a stamp. Is the subject still clear?
2. Then go through it at full size: edges, corners, the darkest and the brightest part.
3. Put before and after side by side, same place, same size. Say what is better and what is worse.
4. For motion, lay five to eight frames next to each other. Each one should be a picture that could stand alone, and the
   steps between them should shrink towards the end.
5. Walk through the final check in `SKILL.md`.

## Sizes

| Size | Stands for |
| --- | --- |
| 1194×834 and 834×1194, touch | iPad Pro, the owner's own device |
| 390×844, touch | Phone |
| 1440×900 | Laptop |
| 360×740, touch | Small phone, for long Turkish words |

Look at one Arabic page for every change of layout or motion. Check reduced motion with `--calm`.

## What a computer in the cloud cannot show

It has no graphics card and no touch screen. Pictures of the 3D scenes are right, but how smoothly they run is unknown. Say so, and ask
for a look on a real device when it matters.
