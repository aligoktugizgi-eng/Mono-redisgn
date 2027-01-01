# Motion

Contents: one clock, scrolling, entrances, several things at once, scroll films, page changes, small answers, under the hand,
recipes, what goes wrong.

## One clock

Lenis, ScrollTrigger and every tween run on GSAP's ticker. Two clocks drift apart by a frame, which shows as shimmer
between text and 3D. `page-motion.tsx` sets it up, so there is no second `requestAnimationFrame` loop for page motion:

```ts
const lenis = new Lenis({ lerp: 0.095, anchors: true, stopInertiaOnNavigate: true, prevent: (node) => node instanceof HTMLDialogElement });
lenis.on("scroll", ScrollTrigger.update);
gsap.ticker.add((seconds) => lenis.raf(seconds * 1000));
gsap.ticker.lagSmoothing(0); // Smoothing would let the page and its scroll position part after a slow frame.
```

Import GSAP from `@/lib/gsap`, which registers the plugins once and holds the media queries:
`motionOk` (motion is welcome), `scrollMotionOk` (and there is a mouse or trackpad), `wheelOk` (Lenis may run).

## Scrolling

- Lenis smooths wheels and trackpads. **Touch keeps its native scrolling.** Fingers notice any delay, and iOS is better at it.
- Never lock, snap or speed up the page. The visitor sets the pace.
- Hold a picture with CSS `position: sticky` in a tall section rather than with a ScrollTrigger pin. It costs nothing, survives
  resizing and cannot jump.
- Call `ScrollTrigger.refresh()` once fonts are in and after a page change. Both already happen in `page-motion.tsx`.

## Entrances

Server components only mark what moves (`marks.tsx`), and `entrances.ts` knows how. What a thing is decides how it arrives:

| What | Mark | How | Time and ease |
| --- | --- | --- | --- |
| Text | `data-reveal` | Light passes over it in reading direction | 1.4 s, power2.inOut |
| Heading | `lines` | Line by line from behind its baseline | 1.25 s, power4.out, 0.1 s apart |
| Rule | `rule` | Drawn from the reading side | 1.3 s |
| Row under a rule | `data-reveal` | Slides out from under its line | 1.25 s, power3.out, 0.14 s apart |
| Joined cards | `slab` | One piece until a saw cuts the joints | 0.75 s per cut |
| Picture | `picture` | Uncovered from below while its camera settles | 1.5 s, power4.inOut, scale 1.3 to 1 |
| Figure | `figure` | Digits roll into place | 2.1 s, power4.inOut |
| Large word | `widen` | Spreads along the width axis, not in Arabic | 1.7 s, power4.out |

- **One focal moment per screen.** A headline or a slab may perform. Whatever stands beside it is there already or only lights up.
- A new kind of content may get a new entrance if it says something about that content. Add it to the table, or use one of these.
- The server sends everything visible. Scripts set the hidden state, and only for blocks below the window. So nobody without
  scripts, with reduced motion or with a slow phone waits for text.
- On touch screens entrances start earlier (`top 90%`) and take two thirds of the time: a thumb moves a page faster than a wheel.
  The words of a hall set off with the hall, and those of a film follow the thumb (`--told`), not the camera that glides after it.
- Triggers use `clamp(top 80%)` and `once`. A block taller than the window gives each of its texts its own trigger, because
  otherwise the lower ones play where nobody sees them.
- Clean up: `clearProps` at the end, and return an undo function for whatever was added to the page. `useGSAP` with
  `revertOnUpdate` calls them when the page changes.
- Move `transform`, `opacity`, `clip-path` and masks. Never `width`, `top` or `margin`, which lay out the page again in each frame.

## Several things at once

Before writing any timing, list everything that moves on the same occasion and give each thing a part:

| Part | What | Moves |
| --- | --- | --- |
| Lead | The one thing visitors must notice | First, furthest, longest |
| Support | What belongs to it: text, button, neighbours | After it, less and shorter |
| Background | Lines, small labels, light | Only lights up |
| Still | All the rest, and every box whose content moves | Not at all |

- Two leads mean the page has not decided what matters. Motion cannot repair that.
- A box and its content never both perform. When a slab arrives, its text is already on it.
- Together is the normal case. Things overlap when their order says something, and wait for each other only when they would cross.
- Gaps shrink within a group (`stagger: { amount: 0.4, ease: "power1.out" }`). Equal gaps tick like a clock.
- A second effect lands with the event it belongs to: light on the impact, a line when the layer stops. Not after a delay that
  happens to look right.
- Whatever leaves goes at once, faster and simpler than it came, and in the direction it came from.
- What can be pressed works from the moment it is visible, even while its neighbours still move.
- Trigger it twice in a row and turn back halfway. Then imagine seeing it for the fiftieth time.

## Scroll films

The state of a film is a function of the scroll position and of nothing else. That makes it run backwards, start anywhere and
survive a fast flick. `follow.ts` turns the `data-scene` marks into a number of scenes, and `story.ts` turns that into a picture.

- The camera rests at every scene and eases out of and into it (`smoother`), so its text can be read. It may step aside on the way.
- Smooth the camera, not the scroll position: its springs may lag a little behind the page (see `scene.md`).
- Texts keep step through the CSS variable `--away`, so they cannot drift from the picture.
- Only what nature does by itself, such as water spreading, may run on time.

## Page changes

`page-turn.ts` uses the browser's View Transitions. A deeper page is laid over the last one like a slab (1 s,
`cubic-bezier(0.6, 0, 0.12, 1)`), and the way back lifts it off. `data-turn="grow"` lets a model grow into the picture of the next
page, `data-turn="match"` cuts between two pages that share a picture. A browser without View Transitions simply changes the
page. Never hold a visitor behind a loading animation.

## Small answers

- Colour answers in 200 ms (`duration-200`), larger parts in 300 ms, panels in 500 ms with `ease-level`. Slower feels broken, because
  the visitor is waiting for it.
- A hover shows what a press will do. An arrow moves 4 px in the direction it leads. Nothing grows or lifts just because it is touched.
- Any answer can be interrupted: use `overwrite: "auto"` and start from where things are, not from where they began.
- Hover effects sit behind `(hover: hover)`, so they do not stick on touch screens.

## Under the hand

- While it is held, a thing follows one to one: no easing, no delay. Once let go, a spring takes over with the speed the hand had.
- A flick counts as much as distance. A hand that rested before letting go has no speed, and a flick back means no.
- At the end of its range it gives way less and less. It never hits a wall.
- It can be caught in mid-flight. Start from where it is on screen, not from where it was going.
- `pointercancel` means that the browser took over, usually to scroll. Go back to rest without judging the move.
- Everything that can be dragged also has buttons and keys. What a key sets off happens at once, because people repeat keys.
- With reduced motion the thing still follows the hand. Only the coasting and the bounce go.

## Recipes

Something that belongs to the scroll position:

```ts
gsap.fromTo(picture, { yPercent: -5.5 }, { yPercent: 5.5, ease: "none", scrollTrigger: { trigger: frame, start: "top bottom", end: "bottom top", scrub: true } });
```

Something that happens once as it comes into view:

```ts
gsap.from(lines, { yPercent: 115, duration: 1.25, stagger: 0.1, ease: "power4.out", scrollTrigger: { trigger: block, start: "clamp(top 80%)", once: true } });
```

Only for those who want it, with everything undone when that changes:

```ts
const media = gsap.matchMedia();
media.add(motionOk, () => {
  const undo = blocks.flatMap(reveal);
  return () => undo.forEach((restore) => restore());
});
```

## What goes wrong

- SplitText before the fonts are in breaks lines in the wrong place. Arabic is split into lines or words, never into letters.
- Safari cuts off a glow outside negative `clip-path` insets. Use padding with an equal negative margin and `overflow: hidden`.
- A CSS variable that changes on a parent in every frame lays out all its children anew. Set `transform` on the thing itself.
- Something that is only see-through still takes clicks and focus. A closed panel also needs `visibility: hidden`.
- A CSS transition on something GSAP moves makes both fight. Clear or avoid the transition.
- Whatever changes its height after loading has to call `ScrollTrigger.refresh()`. The coated floor got shorter without 3D, and
  everything below it came into view a whole window too late. `tests/journeys.spec.ts` walks past it.
- A trigger measured while a picture above it had no height fires too early. Every picture gets its width and height.
