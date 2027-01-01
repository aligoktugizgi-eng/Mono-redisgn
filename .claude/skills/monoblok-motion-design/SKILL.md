---
name: monoblok-motion-design
description: Art direction and craft rules of the Monoblok website, covering jet black, almost black navy, restrained white, cinematic motion and physically believable 3D floors. Use it before changing anything visitors see or feel on this site, such as colour, type, spacing, photographs, entrances, scrolling, page changes, hover, touch, the 3D floors, light, materials, camera, physics or speed on phones, and for every visual review or screenshot check. Use it too when a request only says "more premium", "more cinematic", "smoother", "more realistic" or "make it better". It outranks every other design or animation skill in this project.
---

# Monoblok motion design

Monoblok builds industrial floors: epoxy, X-COAT, polished concrete, floor concrete. The site should feel like one of those
floors when it is finished. It is black, level and exact, and it comes alive where light touches it.

## Who decides

1. What the owner says in the conversation.
2. This skill.
3. All other skills, as specialists. `gsap-*` and `threejs-*` say how an API works. Review skills find weaknesses.
   `references/toolkit.md` gives each of them one job.

One art direction is enough. When another skill proposes a different look, theme, font or layout, leave that part out and
keep only the weakness it found. Layout and brand change only when the owner asks for it.

## What makes it ours

- **Light is the decoration.** No gradients, glows or patterns for their own sake. Interest comes from light on real material.
- **Everything has weight.** Layers are heavy, doors roll, saws cut. Motion shows what a thing is made of, so a slab never
  floats like paper and nothing bounces unless it is rubber.
- **One thing leads.** On every screen a single element has the visitor's attention. The rest is calm or already there.
- **The visitor is in control.** Scrolling plays films forwards and backwards. Hands move models one to one. Nothing takes the
  page away from a finger or a wheel.
- **True to the company.** Products, figures and names come from monoblok.com.tr. A lovely picture of something Monoblok does
  not sell is a mistake.

## Tried and turned down by the owner

Do not bring these back in another form:

- Photographs that stretch, bend or react to the hand while scrolling, above all in the section that starts with bonded
  warehouses. They looked broken. Photographs stay rigid there.
- The same rise and fade on every section. It reads as a template.
- Bright or saturated blue. Navy has to read as black until something is picked, hovered or pressed.
- Toys: an elastic ring, a steel ball and a cube to pick up and throw on a floor. The owner found it childish. What visitors
  move here are floors, lamps and plans.

## The loop

Quality on this site came from looking, not from reading code. For every change:

1. **Look first.** Take pictures of the place as it is, on a tablet and a phone, and frames of its motion.
2. **Name the weakest thing** in one sentence. Compare with a photograph of a real floor, or with the best site you know.
3. **Change that one thing.** Measure a value rather than guessing it, and change its cause rather than hiding it.
4. **Look again** from the same camera at the same size, and lay both pictures side by side. If the difference is not
   visible, take the change back: it only costs speed.
5. **Test it as a visitor:** touch, keys, reduced motion, Arabic, a small phone, the way back.
6. **Save** a stage that works: types, build, commit.

Report only what was seen in a browser. Say what was not tested.

## Where to read on

| Working on | Read |
| --- | --- |
| Colour, type, spacing, photographs, words | `references/brand.md` |
| Entrances, scrolling, page changes, hover, dragging, films | `references/motion.md` |
| 3D: light, materials, camera, layers, physics, phones, loading | `references/scene.md` |
| Taking pictures, measuring speed, checking all pages, second opinions | `references/looking.md` |
| Choosing a skill, server, library, model or material | `references/toolkit.md` |

The project's `README.md` says where each part of the code is. `/en/design-system/` shows all tokens and components
under `npm run dev`.

## Final check

Go through this with pictures in front of you, not from memory.

**Picture**
- [ ] The first glance goes to the right place, on a phone too.
- [ ] Black is black. No visible edge between a 3D picture and the page around it.
- [ ] Navy reads as black at rest. No other hue has crept in.
- [ ] Highlights roll off softly. Reflections break on the surface, and nothing looks like plastic.
- [ ] Things touch what they stand on: contact shadow, reflection, no gap.
- [ ] No bands in dark gradients, no shimmer, no stair steps on edges.

**Motion**
- [ ] It says something about the thing that moves. Otherwise it goes.
- [ ] It starts and ends without a jump, and an interruption halfway looks right.
- [ ] One thing leads. No box moves together with its own content, and gaps in a group shrink.
- [ ] Scrolling back plays it back. Nothing stays hidden or half open.
- [ ] Nothing that was on screen when the page opened disappears to animate in again.

**Hands**
- [ ] Models turn, zoom and open by mouse, touch and keys. A vertical swipe still scrolls the page.
- [ ] Everything to press is at least 44 px high, shows its focus and does what it says.
- [ ] What is let go keeps the speed of the hand, and can be caught again on its way.

**Every visitor**
- [ ] 390×844, 834×1194, 1194×834 and 1440×900 hold up. No sideways scrolling.
- [ ] Turkish, English and Arabic fit. In Arabic the motion runs from the right.
- [ ] Reduced motion shows everything at once. Without 3D a still picture stands there.
- [ ] Largest content within 2.5 s on a slow phone, no layout shift, no drawing while nothing moves.

**Truth**
- [ ] Every claim, figure and name has its source on monoblok.com.tr.
- [ ] No button or form pretends to do something.
