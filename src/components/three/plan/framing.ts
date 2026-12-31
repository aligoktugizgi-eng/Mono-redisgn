/** Room that texts take from the picture, as shares of it. */
export interface Margins {
  top: number;
  bottom: number;
  side: number;
  /** Taken from the side where the texts start, on top of that, when the camera is close to a part of the plan. */
  words: number;
}

interface View {
  az: number;
  pol: number;
}

/** How the plan of all floors is laid out, and from where it is seen. */
export interface Framing {
  /** Metres of the plan, across and deep. */
  floor: readonly [number, number];
  /** Of the still picture. A wider window shows a slice of it, in the scene as well. */
  shape: number;
  /** Half of what the camera takes in from top to bottom, one metre away. */
  tangent: number;
  /** The whole plan, and a part of it. */
  whole: View;
  part: View;
  margins: Margins;
}

const tangent = Math.tan((13 * Math.PI) / 180);

export const framings = {
  /** Upright screens. The texts stand above the floor, and the scene measures how much they take. */
  tall: {
    floor: [3, 5.2],
    shape: 1.6,
    tangent,
    whole: { az: -0.24, pol: 0.66 },
    part: { az: -0.16, pol: 0.66 },
    margins: { top: 0.34, bottom: 0.05, side: 0.05, words: 0 },
  },
  /** A tablet lying down. The texts fill the corner that the slant of the floor leaves free. */
  wide: {
    floor: [5.6, 3.5],
    shape: 1.6,
    tangent,
    whole: { az: -0.42, pol: 0.93 },
    part: { az: -0.2, pol: 0.82 },
    margins: { top: 0.13, bottom: 0.11, side: 0.045, words: 0.14 },
  },
  /** Most windows on a computer. Low as they are, the floor is longer and seen flatter, or it would run into the texts. */
  low: {
    floor: [6.6, 2.97],
    shape: 2,
    tangent: (tangent * 1.6) / 2,
    whole: { az: -0.28, pol: 0.94 },
    part: { az: -0.18, pol: 0.84 },
    margins: { top: 0.2, bottom: 0.09, side: 0.036, words: 0.14 },
  },
} satisfies Record<string, Framing>;

/** Windows for `low`, as the variant of the same name in globals.css. The section is never higher than 58rem or 48vw. */
export const LOW = "(min-width: 64rem) and (min-aspect-ratio: 7/4), (min-width: 101.5rem)";

export const isUpright = (width: number, height: number) => width < height * 0.95;
