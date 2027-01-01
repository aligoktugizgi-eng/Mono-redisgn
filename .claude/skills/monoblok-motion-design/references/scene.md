# 3D

Contents: the frame around a scene, light, baked halls, materials, the lens, camera, the floor viewer, layers that part, physics,
phones, loading, when to add a tool.

## The frame around a scene

A still picture is there first and stays good enough. The live scene has to earn its place:

1. `detectQuality()` answers `null`, `low` or `high`. With `null` the still picture stays.
2. The scene's code loads after the page is usable and close to where it is needed.
3. Shaders compile ahead (`compile`), the first frame is checked (`shows`), then it fades in over the still picture.
4. `watch` and `Quiet` bring the still picture back when the graphics chip or a shader fails.
5. `Pace` finds the sharpest picture the device draws in time. Too slow for good means back to the still picture.
6. Drawing is on demand. Off screen, or a while after the last movement, nothing is drawn.

React Three Fiber holds the canvas and its life cycle. The scene itself is plain three.js in classes with `step(seconds)`, `draw()`
and `dispose()`, because React state in a frame loop costs frames. Pass numbers through uniforms and refs. Free every
geometry, texture and target in `dispose`.

## Light

Floors look real because long ceiling lights stretch across them. The floor viewer solves its studio exactly in the
shader (`floor/studio.ts`): rectangles in space instead of an environment map.

- **A row of long lights** makes the reflection. Its edge shows roughness and unevenness better than anything else, so every
  sealed surface needs one crossing it.
- **Warm key** from the front left, large and soft. **Cool rim** from behind on the right, about a third as strong, which draws
  the outline against black. **A small lamp** for the broken corner.
- Layers shade and mirror each other. Shadows get softer with height, so visitors can read how far apart they are.
- The lights turn with the camera, as around a turntable, so no view falls dark.
- `assets/floor/reference.py` renders the same studio with a path tracer. Compare against it before changing any strength.
- Work in linear light, let lamps be far brighter than white, and let the lens roll them off.

## Baked halls

A room full of goods needs light that bounces between hundreds of things, which no phone can work out live. The hall on the homepage
is built in Blender from real parts, and its light is traced once (`assets/hero`, start with the README there).

- **Model the real thing, then flatten it.** Every carton, sack and post exists in full detail for the light. The web gets a few flat
  patches per part that carry the finished picture, cut out along the outline (`alphaToCoverage` keeps those edges smooth).
- **Bake from where the visitor stands.** Shine depends on the eye, so each bay is baked from a few steps before it. This only works
  where the camera keeps to a path. A thing that visitors turn needs live light, like the floor viewer.
- **Finer near, coarser far.** Points on the sheet go where the camera comes close. Backs and undersides get few or none.
- **Repeat without being caught.** One stretch of 11.2 m, mirrored for the other side and moved on by half, so twins never face
  each other.
- **Keep what moves live.** Lamps, haze, dust, the laser and everything the floor mirrors are worked out per picture. For the floor, the
  same patches are drawn once more upside down and then smeared, more so with distance.
- **Dark tones need steps.** Store the cube root of the light. Stored plainly, shadows break into bands.
- **No brand names.** Labels show bars, arrows and grey lines instead of words.
- Free sources that hold up in a close-up: Poly Haven and ambientCG, both CC0. Give their models our own skins, so that no
  recognisable product stands in the hall.
- **Mirrors show a real room.** The floors in the viewer mirror `assets/hall`, a rendered hall, and not only drawn lamps. A shape
  that visitors recognise in a reflection does more for gloss than any roughness value.

The coated floor on the homepage (`three/pour`) takes this further: bare concrete, and the hall as a level coat mirrors it, are
two renders from the same spot, one of them from under the floor. The shader only has to work out the liquid: where its edge is,
how high it stands, and which part of the mirrored picture it shows. That is one triangle and five pictures.

## Materials

Physically based values in linear colour. The eye forgives a wrong colour sooner than a wrong roughness.

| Surface | Body colour (linear) | Roughness | What makes it real |
| --- | --- | --- | --- |
| Clear top coat | 0.016 to 0.022, nearly clear | 0.020 to 0.025 | Bends what is behind it, bright cut edge, long waves from pouring |
| Coloured epoxy | 0.002 to 0.010, black with a trace of navy | 0.050 to 0.055 | Reflection wavers slightly, quartz shows at the cut |
| Smoked primer | 0.009 to 0.015 | 0.075 | Lets the concrete through, roller marks |
| Polished concrete | 0.10 grey | 0.075 | Cut stones with their own colours, sharp but uneven reflection |
| Trowelled concrete | 0.05 | 0.21 | Arcs of the machine, clouds of tone |
| Bare concrete | 0.075 to 0.10 | 0.42 to 0.46 | Sand, pores, broken edge with stones |

- **Two sizes of unevenness** on every surface: long waves and fine grain. One alone looks like plastic, none looks like a computer.
- **Roughness varies too**, by a few hundredths, more where people walk.
- **Show the inside.** Cut edges tell visitors what they buy: quartz in resin, stones in concrete, clean layers.
- Metal has metalness 1 and coloured reflection. Everything else has 0. Values between are for dust and rust only.
- Clear layers have thickness. They bend the picture behind them (index about 1.5) and their edges catch light.
- Fine normals get rougher with distance (specular antialiasing), otherwise they sparkle.
- Any new material is judged in a close-up, at grazing light and next to a photograph of the real one.
- Creases, trowel marks and pores come from scans. Noise that was drawn for one material looks torn or woven on another.
- A pattern that repeats shows as a grid once the contrast is stretched. Lay the same texture over itself, turned and at another size.
- A clear plate needs a cut edge that scatters. Without it, its far side glitters as soon as the model moves.
  A sawn side also lets light out at every angle. Treated like polished glass, it throws light back at flat angles, and
  each number of bounces ends in a hard line, so the edge breaks into light and dark blocks.

## The lens

Every scene goes through `lens.ts`: focus, glow, film response, fall-off into the page, grain, and a shutter that smears fast
moves (1/75 s). There is no second effects library, because each one would draw the picture again.

- Grain sits in the middle tones and black stays black, so the picture can meet the page without an edge.
- Noise below one tone step keeps dark gradients free of bands.
- Blur grows with distance from the subject. At rest the lens adds up 64 exposures (`refine`), which gives soft shadows and
  clean edges. After that nothing is drawn.
- A strong effect is a wrong one. If a visitor would name it ("bloom"), halve it.

## Camera

- Critically damped springs on every axis (`rig.ts`), so a move can be redirected at any moment without a jump. Paces: 1.55 for the
  opening, 2.5 for a shot, 4.5 for coasting, 17 under a hand.
- Shots are named and written down (`systems.ts`), not reached by accident. Each one frames a subject and leaves room for its text.
- Move like a crane: one leading axis, the others following. Arrive slowly. No wobble, no roll.
- The camera leans a little towards the mouse and drifts slowly at rest, then stops. Movement without end wastes battery.
- Never pass through a surface and never look under the floor.

## The floor viewer

- Four systems share one stage, camera and light, so differences come from the floor alone. Changing the system closes the
  model, dims the lights, pours the new layers in the order they are built, and opens it again.
- Turning is one to one with coasting after. Up and down is limited to what a person standing beside it could see.
- Picking works on the model, in the list and by keys. All three show the same state, and the camera visits the layer.
- Zoom by pinch, buttons and keys. One tap leads back to the opening view.
- On touch, a sideways drag turns the model and a vertical swipe scrolls the page (`touch-action: pan-y`).
- Text belongs to the page, not to the canvas: it is readable, translatable and there without 3D.

## Layers that part

- `open` runs from 0 (as built) to 1 (apart). Each layer knows where it rests and how far it rises (`rest`, `lift` in `systems.ts`).
  The upper ones rise further, so gaps grow upwards and every layer shows its surface.
- Parting takes 2.1 s and slows down for long, like something heavy on a crane. Joining takes 1.1 s, and the last one lands softly.
- A slider drives the same value by hand. The camera follows from the close shot to the wide one.
- While layers move, their shadows and reflections move with them. That is what makes the gap believable.
- Order and thickness follow the real build-up. Thin films are drawn thicker than they are, and the text says so.

## Physics

- Something held follows the hand like a real weight: light parts quickly (38 per second), heavy ones slowly (13). It never
  passes through its neighbours, which give way on a cushion of air.
- Released parts swing back on a soft spring, or drop if the floor is assembled. Heavy things bounce once, barely.
- Fixed steps (1/240 s) with what is left over carried on. A step that follows the frame rate behaves
  differently on every device.
- Clamp speeds and what a hand can pull. Check that nothing gets stuck, leaves the floor or shakes at rest.
- Physics belongs where visitors expect to grab something. Not in photographs, and not in text.

## Phones

- `low` starts at 0.85 million pixels per frame and climbs to 1.4. `high` starts at 2.6 and climbs to 5.2. Pixels cost more than triangles.
- Small textures (`-sm`), fewer samples for reflections, less dust, and no picture bent through clear layers.
- iPad Pro counts as `high`, although Safari reports few cores.
- Phones get their own framing. The model fills the width, and text stands below it.
- Test touch in Safari's engine as well as in Chrome.

## Loading

- Models go through `gltfpack`, textures are WebP. Now: floor model 161 KB, hall 55 KB plus
  its sheet of light (1.4 MB on `high`, 0.47 MB on `low`). The four floors share one set of textures:
  2.0 MB and about 53 MB on the graphics chip on `high`, 0.45 MB and 14 MB on `low`. Spend more only where a close-up shows it.
- A scene loads what it shows, and shortly before it is needed.
- `settle.ts` gets every scene ready: pictures are unpacked beside the page and uploaded one per frame, shaders are built a few at a time
  and each asked for once. Never load a picture for 3D as an image element, it would be unpacked while the page stands still.
- On Windows the browser translates shaders for Direct3D, which takes much longer than elsewhere. Measure a first visit there with
  `why.mjs`, see `looking.md`.
- Whatever 3D adds must not delay the headline. Measure before and after.

## When to add a tool

The scenes need no physics, effects or animation library now. Tried with this project's versions on 28 December 2026, packed size for
visitors: Rapier 0.21 with soft bodies 1.6 MB, React Three Rapier 0.8 MB without soft bodies, React
Postprocessing 45 KB and another full picture per effect, Motion 55 KB, React Spring 17 KB. These would change that:

- Many bodies that collide, or things that tear: Rapier, on that page only and loaded when it is needed.
- More than about 100 MB of textures on the graphics chip: KTX2 through glTF Transform.
- Light that bounces between many surfaces: bake it in Blender, and keep the lamps' reflections live.
- Lamps that switch on a picture: render the light of every group apart (light groups in Cycles), store three groups in the three
  channels of one AVIF (4:4:4), and add them up in a shader before the film curve. Five groups at 3840 pixels cost about as much
  as one photograph, and every step between dark and bright is right. See `closing/lamps.ts` and `assets/closing`.
