/** How a floor is finished, and so what a lamp shows on it. Numbers without a unit compare with the worn floor, which has 1. */
export interface Finish {
  /** Roughness: 0.02 mirrors the lamp as a line, 0.1 as a soft band. */
  rough: number;
  /** How much of the lamp it mirrors. */
  gloss: number;
  /** Scratches, pores and wear. */
  relief: number;
  /** Arcs a power trowel leaves. */
  arcs: number;
  /** Long, low waves, as in poured resin. */
  waves: number;
  /** Brightness of the cut stones in its surface, 0 to 1. */
  stones: number;
  /** Bends the reflection at the upper end of the floor. At the lower end it is level. */
  uneven: number;
}

export const finishes = {
  /** Years of traffic. */
  worn: { rough: 0.05, gloss: 1, relief: 1, arcs: 1, waves: 1, stones: 0, uneven: 0 },
  /** New concrete under the power trowel. */
  trowelled: { rough: 0.06, gloss: 0.85, relief: 0.45, arcs: 2.4, waves: 1, stones: 0, uneven: 0 },
  /** Epoxy that levelled itself. */
  poured: { rough: 0.022, gloss: 1.5, relief: 0.05, arcs: 0, waves: 1.5, stones: 0, uneven: 0 },
  /** Concrete under a thin clear seal. */
  sealed: { rough: 0.034, gloss: 1.15, relief: 0.28, arcs: 1.3, waves: 1.2, stones: 0, uneven: 0 },
  /** Ground and polished until the stones show. */
  polished: { rough: 0.018, gloss: 1.4, relief: 0.06, arcs: 0, waves: 0.35, stones: 1, uneven: 0 },
  /** Hills and hollows, taken out from top to bottom. */
  levelled: { rough: 0.045, gloss: 1, relief: 0.7, arcs: 0.8, waves: 1, stones: 0, uneven: 1 },
  /** Due for repair. */
  battered: { rough: 0.06, gloss: 0.8, relief: 1.6, arcs: 0.6, waves: 1.4, stones: 0, uneven: 0.25 },
} satisfies Record<string, Finish>;

export type FinishName = keyof typeof finishes;
