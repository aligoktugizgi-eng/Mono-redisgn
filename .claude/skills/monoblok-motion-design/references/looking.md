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
node hands.mjs --serve                                                                # presses all live 3D, needs a graphics card
node soft.mjs /en/ /en/expertise/ --size 1194x834 --density 2                         # pictures shown larger than they are
```

- `BASE=http://localhost:3111` points them at another address.
- A new tool may skip drawing only once a scene is live. The scenes look at their own first picture, and one that finds it empty gives up.
- Try fields and filters before the scripts have arrived, too. `tests/journeys.spec.ts` shows how to hold the scripts back.
- The still pictures of the 3D scenes come from `node assets/<scene>/render-stills.mjs`. Render them again after changing a scene,
  because they stand in for it on weak devices.
- Speed and accessibility: the `chrome-devtools` server in `.mcp.json` has a Lighthouse audit and performance traces.

## Measure on a real graphics card

`speed.mjs` opens an invisible Chrome or Edge without a frame limit and measures what one picture of each scene costs. The numbers mean
something only on a computer with a graphics card:

```bash
node .claude/skills/monoblok-motion-design/scripts/speed.mjs --serve --out .next/cache/speed     # after npm run build
```

When something hitches, `why.mjs` in the same folder scrolls there and names the code behind every long moment, and `shaders.mjs` lists how
long the browser builds each shader. For a comparison, run the old version on a second port and give both the same page and size.

| Screen | One picture may take |
| --- | --- |
| 60 Hz, most phones and laptops | 16.7 ms |
| 120 Hz, iPad Pro | 8.3 ms |
| 240 Hz, the owner's PC | 4.2 ms |

Look at the worst value first. One long gap while scrolling is what people call "not smooth", however good the average is. It usually means
that something loads, compiles or lays out the page at that moment. First values on an RTX 4070 Ti, 28 December 2026, 1920×1080: hall
0.6 ms, floor under the hand 1.4 ms, but once 563 ms when scrolling away from the hall and up to 35 ms in the cut-open building.

## Ask for a second opinion

A checker counts and knows nothing about this company. So every finding goes past this skill before anything changes.

1. **Machines first:** `every-page.mjs`, an accessibility check, a checker for generic looks.
2. **Then one reviewer with one question**, for example "Where does the eye go first?" Several at once argue about taste.
3. **Sort:** a fault (fix it), a matter of taste that this skill has settled (leave it), or a good point about layout or brand (ask the owner).

Findings that are intended here: tall buttons in the floor viewer, two pictures held by `position: sticky`, text that waits below the
window, more photographs than usual, hardly any colour.

## Judge them

1. Look at the picture small, about the size of a stamp. Is the subject still clear?
2. Then go through it at full size: edges, corners, the darkest and the brightest part.
3. Put before and after side by side, same place, same size. Say what is better and what is worse.
4. For motion, lay five to eight frames next to each other. Each one should be a picture that could stand alone, and the
   steps between them should shrink towards the end.
5. Disturb it: press twice, turn back halfway, scroll fast, resize, use only the keyboard, fill in far too long texts.
6. Walk through the final check in `SKILL.md`.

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
