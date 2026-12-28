/**
 * The film, second by second. Water falls on bare concrete and soaks in. A floor is built on it, layer by layer.
 * Water falls again, on the same spot, and this time it stays on top.
 * `node render.mjs edit` opens these curves in a panel (Theatre.js), to be dragged by hand.
 */

/**
 * Seconds and values. A curve runs softly through its keys and never swings past one. It stands still for a moment at
 * a `rest`, and jumps to the next key at a `cut`. Two keys alone make a straight line.
 */
export type Key = readonly [at: number, value: number, way?: "rest" | "cut"];
export type Curves = Record<string, readonly Key[]>;

/** Seconds until the last lamp is out. The card with the logo follows. */
export const LENGTH = 26;
/** Where the first drop lands, both times. Metres on the floor, and its radius. */
export const spot = { x: 0.28, z: 0.12, size: 0.04 };
/** When it starts to rain, how fast the water falls, and whether the floor drinks it. */
export const rains = [
  { from: 1.15, until: 6, rate: 0.75, soaks: true },
  { from: 18.05, until: LENGTH, rate: 0.75, soaks: false },
] as const;
/** When each of the four lamps under the roof comes on and goes out. */
export const lamps = [
  { on: 4.25, off: 25.1 },
  { on: 4.4, off: 24.9 },
  { on: 4.62, off: 25.3 },
  { on: 4.95, off: 25.55 },
] as const;
/** Before that there is one small lamp, low behind the slab, which throws a pool of light on the spot. Metres from the spot, and how wide its beam is, in radians. */
export const low = { on: 0.35, off: LENGTH, x: -1.72, y: 0.4, z: -0.34, beam: 0.17 };

/** Heights of the surfaces the first and the last drop fall on. */
const [concrete, sealed] = [0.44, 0.734];

/** Where the camera stands, as in rig.ts: turn, angle from straight above, distance, and the point it looks at. `near` is how much closer than that point it is sharp. */
const camera = {
  az: [[0, 1.02], [3.6, 0.84], [6.4, 1.12], [10.2, 0.76, "cut"], [10.2, 0.46], [13.9, 0.64, "cut"], [13.9, 1.02], [17.6, 0.64, "cut"], [17.6, 1.0], [20.6, 0.84], [24, 0.6], [26, 0.52]],
  pol: [[0, 1.36], [3.6, 1.26], [6.4, 1.21], [10.2, 1.17, "cut"], [10.2, 1.3], [13.9, 1.2, "cut"], [13.9, 1.34], [17.6, 1.25, "cut"], [17.6, 1.34], [20.6, 1.26], [24, 1.13], [26, 1.12]],
  dist: [[0, 1.25], [3.6, 0.92], [6.4, 3.7], [10.2, 3.2, "cut"], [10.2, 1.12], [13.9, 1.34, "cut"], [13.9, 2.4], [17.6, 2, "cut"], [17.6, 1.25], [20.6, 0.92], [24, 7], [26, 7.3]],
  x: [[0, 0.3], [3.6, 0.28], [6.4, 0.2], [10.2, 0.36, "cut"], [10.2, 0.46], [13.9, 0.44, "cut"], [13.9, 0.32], [17.6, 0.3, "cut"], [17.6, 0.29], [20.6, 0.28], [24, 0], [26, 0]],
  y: [[0, concrete + 0.03], [3.6, concrete + 0.02], [6.4, 0.36], [10.2, 0.44, "cut"], [10.2, 0.585], [13.9, 0.575, "cut"], [13.9, 0.67], [17.6, 0.7, "cut"], [17.6, sealed + 0.03], [20.6, sealed + 0.02], [24, 0.82], [26, 0.82]],
  z: [[0, 0.14], [3.6, 0.12], [6.4, 0.1], [10.2, 0.26, "cut"], [10.2, 0.36], [13.9, 0.34, "cut"], [13.9, 0.22], [17.6, 0.2, "cut"], [17.6, 0.13], [20.6, 0.12], [24, 0], [26, 0]],
  near: [[0, 0], [3.6, 0], [6.4, 0.6], [10.2, 0.4, "cut"], [10.2, 0], [13.9, 0, "cut"], [13.9, 0.15], [17.6, 0.1, "cut"], [17.6, 0], [20.6, 0], [24, 0.35], [26, 0.35]],
  /** How wide the lens is open, against the live scene on the site. */
  open: [[0, 1.5], [3.6, 1.5], [6.4, 1.1], [10.2, 1.1, "cut"], [10.2, 1.5], [13.9, 1.5, "cut"], [13.9, 1.4], [17.6, 1.4, "cut"], [17.6, 1.5], [20.6, 1.5], [24, 1], [26, 1]],
} satisfies Curves;

/** How far the lamps are turned away from the camera, the strength of the light, and the levelling laser on its way over the slab. */
const light = {
  lamp: [[0, -1.35], [3.6, -1.1], [6, 0.05], [10.2, 0.12, "cut"], [10.2, -0.1], [13.9, 0.1, "cut"], [13.9, -0.12], [17.6, 0.1, "cut"], [17.6, 0], [26, 0.06]],
  power: [[0.35, 0, "rest"], [1, 0.05], [4.25, 0.05, "rest"], [5.6, 1, "rest"], [24.8, 1, "rest"], [25.7, 0, "rest"]],
  low: [[4.3, 1, "rest"], [5.9, 0, "rest"]],
  laser: [[4.5, 0], [6.3, 1]],
} satisfies Curves;

/** How much of each layer has been laid, how dry the slab is again, and how far the layers are apart. */
const work = {
  dry: [[3.9, 0, "rest"], [6, 1, "rest"]],
  primer: [[6, 0, "rest"], [8.6, 1, "rest"]],
  resin: [[7.8, 0, "rest"], [10.3, 1, "rest"]],
  quartz: [[9.4, 0], [12.8, 1]],
  bed: [[10.33, 0], [13.73, 1]],
  gloss: [[13.3, 0], [16.3, 1, "rest"]],
  top: [[15.7, 0], [17.5, 1, "rest"]],
  apart: [[20.9, 0, "rest"], [23.4, 1, "rest"]],
} satisfies Curves;

export const curves = { camera, light, work };
