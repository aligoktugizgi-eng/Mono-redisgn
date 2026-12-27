/** Points of a sheet, across and up. Between them runs a smooth spline. */
export const COLUMNS = 27;
export const ROWS = 19;
/** A sheet is larger than the window, so no swing ever shows its sides or its lower end: below and above by a share of its height, and in width. */
export const BELOW = 0.3;
export const ABOVE = 0.045;
export const WIDE = 1.14;
/** Height of a sheet that is put away. Its upper rim is then just below the window. */
const AWAY = -ABOVE - 0.012;

const STEP = 1 / 240;
/** Speed of a wave in the rubber, in window heights per second: along the sheet, and for ripples that stand out of it. */
const wave = { along: 3.5, out: 2.1 };
/** How strongly each place is drawn to where it belongs, and how fast it calms down. */
const draw = { held: 112, pulled: 90, loose: 3, calm: 11 };
/** Air that gets under a flying sheet lifts it. */
const ripple = { back: 62, calm: 6, air: 0.055 };
/** Rubber that is pulled long gets narrow. */
const narrow = { by: 20, back: 95, calm: 13 };
/** The snap starts where the sheet is held and runs through it: seconds per window height, down and sideways, and until a place is held. */
const spread = { down: 0.17, side: 0.2, grips: 0.14 };
/** Before it snaps, the sheet is pulled this far into the window: where the hand is, and beside it. */
const pull = { far: 0.36, beside: 0.09, width: 0.3 };
/** In a narrower window waves run across as slowly as in one this wide, or the sheet would come up like a board. */
const NARROW = 1.25;

/** How far a place on a sheet is from where it belongs, and how it is turned and stretched there. */
export interface Bend {
  /** Sideways and up, in window heights. */
  x: number;
  y: number;
  /** Towards the camera. */
  z: number;
  /** How the move changes sideways and upwards. */
  xx: number;
  xy: number;
  yx: number;
  yy: number;
}

/**
 * One picture on a sheet of rubber. Below the window at first, it is pulled up against its own tension, and once
 * the pull is strong enough it snaps over the picture before it, swings a little too far and comes to rest exactly flat.
 *
 * Three fields on a small grid, each a damped wave: how far every place has come up, how far it has moved sideways,
 * and how far it stands out of the plane.
 */
export class Sheet {
  /** Four numbers per point, counted in window heights: sideways, up (1 is in place), out of the plane, and the strain. */
  readonly field = new Float32Array(COLUMNS * ROWS * 4);
  private readonly speed = new Float32Array(COLUMNS * ROWS * 3);
  private readonly push = new Float32Array(COLUMNS * ROWS * 3);
  /** Whether it has snapped over. */
  on = false;
  private since = 9;
  /** How strongly it is pulled before that, from 0 to 1, and at which place across the window. */
  tension = 0;
  hand = 0.5;
  /** Folds around the hand. They follow the pull, and are gone soon after it lets go. */
  folds = 0;
  /** What the scrolling page adds to its length, up or down. */
  tug = 0;
  /** Width of the window, counted in its height. */
  aspect = 1.4;
  /** True while anything moves. */
  busy = false;

  /** Puts it in place, or away, at once. */
  set(on: boolean) {
    this.on = on;
    this.since = 9;
    this.speed.fill(0);
    this.folds = 0;
    for (let n = 0; n < COLUMNS * ROWS; n++) this.field.set([0, on ? 1 : AWAY, 0, 0], n * 4);
    this.busy = false;
  }

  snap(on: boolean) {
    if (on === this.on) return;
    this.on = on;
    this.since = 0;
    this.busy = true;
  }

  /** A finger or a mouse makes a small dent, which runs off as a ripple. */
  touch(x: number, y: number, force: number) {
    for (let j = 0; j < ROWS; j++) {
      for (let i = 0; i < COLUMNS; i++) {
        const dx = (across(i) - x) * this.aspect;
        const dy = upwards(j) - y;
        this.speed[(j * COLUMNS + i) * 3 + 2]! -= force * Math.exp(-(dx * dx + dy * dy) / 0.009);
      }
    }
    this.busy = true;
  }

  /** Height of the upper rim in the window, from 0 at the bottom to 1 at the top. */
  edge(x: number) {
    return 1 + ABOVE + this.at(x, 1 + ABOVE).y;
  }

  /** True once it hides whatever lies under it. */
  get covers() {
    if (!this.on) return false;
    const top = (ROWS - 1) * COLUMNS;
    for (let i = 0; i < COLUMNS; i++) if (this.field[(top + i) * 4 + 1]! < 1 - ABOVE || this.field[i * 4 + 1]! > 1 + BELOW) return false;
    return true;
  }

  /** The smooth surface at a place, given from 0 to 1 across and up the window. The same spline as in the shader. */
  at(x: number, y: number): Bend {
    const u = Math.min(Math.max((x - 0.5) / WIDE + 0.5, 0), 1) * (COLUMNS - 1);
    const v = Math.min(Math.max((y + BELOW) / (1 + BELOW + ABOVE), 0), 1) * (ROWS - 1);
    const [i, j] = [Math.min(Math.floor(u), COLUMNS - 2), Math.min(Math.floor(v), ROWS - 2)];
    const [wu, wv] = [weights(u - i), weights(v - j)];
    const [du, dv] = [slopes(u - i), slopes(v - j)];
    const bend = { x: 0, y: -1, z: 0, xx: 0, xy: 0, yx: 0, yy: 0 };
    const [perX, perY] = [(COLUMNS - 1) / (this.aspect * WIDE), (ROWS - 1) / (1 + BELOW + ABOVE)];
    for (let b = 0; b < 4; b++) {
      const row = Math.min(Math.max(j + b - 1, 0), ROWS - 1) * COLUMNS;
      for (let a = 0; a < 4; a++) {
        const k = (row + Math.min(Math.max(i + a - 1, 0), COLUMNS - 1)) * 4;
        const [fx, fy] = [this.field[k]!, this.field[k + 1]!];
        const w = wu[a]! * wv[b]!;
        const [wx, wy] = [du[a]! * wv[b]! * perX, wu[a]! * dv[b]! * perY];
        bend.x += fx * w;
        bend.y += fy * w;
        bend.z += this.field[k + 2]! * w;
        bend.xx += fx * wx;
        bend.xy += fx * wy;
        bend.yx += fy * wx;
        bend.yy += fy * wy;
      }
    }
    return bend;
  }

  /** Moves on by the time that has passed. Returns false while it lies still. */
  advance(seconds: number) {
    if (!this.busy && this.tension === 0 && this.tug === 0) return false;
    const steps = Math.max(1, Math.ceil(seconds / STEP - 0.01));
    let stir = 0;
    for (let n = 0; n < steps; n++) stir = this.step(seconds / steps);
    // Not while it is still falling back.
    const pulled = this.tension * Math.min(Math.max(2.5 - this.edge(this.hand) * 5, 0), 1);
    this.folds += (pulled - this.folds) * (1 - Math.exp(-seconds * (this.on ? 7 : 12)));
    this.busy = stir > 0.0004;
    if (!this.busy && this.tension === 0 && this.tug === 0) this.set(this.on);
    return true;
  }

  /** Moves on by a moment. Returns how much is still going on. */
  private step(h: number) {
    const { field, speed, push, on, hand, tension, aspect, tug } = this;
    this.since += h;
    const broad = Math.max(aspect, NARROW);
    const wide = (broad * WIDE) / (COLUMNS - 1);
    const high = (1 + BELOW + ABOVE) / (ROWS - 1);
    const [wx, wy] = [1 / (wide * wide), 1 / (high * high)];
    const along = wave.along * wave.along;
    const out = wave.out * wave.out;
    for (let j = 0; j < ROWS; j++) {
      const v = j / (ROWS - 1);
      for (let i = 0; i < COLUMNS; i++) {
        const n = j * COLUMNS + i;
        const k = n * 4;
        const m = n * 3;
        const l = (i > 0 ? n - 1 : n) * 4;
        const r = (i < COLUMNS - 1 ? n + 1 : n) * 4;
        const d = (j > 0 ? n - COLUMNS : n) * 4;
        const u = (j < ROWS - 1 ? n + COLUMNS : n) * 4;
        const [x, y, z] = [field[k]!, field[k + 1]!, field[k + 2]!];
        const beside = (across(i) - hand) * broad;

        // Where this place is drawn to, and how strongly.
        let goal: number;
        let hold: number;
        if (on) {
          const late = this.since - Math.abs(beside) * spread.side - (1 - v) * spread.down;
          hold = draw.loose + (draw.held - draw.loose) * Math.min(Math.max(late / spread.grips, 0), 1);
          goal = 1 + tug * (tug > 0 ? v : 1 - v);
        } else {
          const late = this.since - v * spread.down - Math.abs(beside) * spread.side * 0.7;
          hold = draw.pulled * Math.min(Math.max(late / spread.grips, 0), 1);
          goal = AWAY + tension * (pull.beside + (pull.far - pull.beside) * Math.exp(-(beside * beside) / (2 * pull.width * pull.width))) * v * v;
        }
        const length = (field[u + 1]! - field[d + 1]!) / (high * (j > 0 && j < ROWS - 1 ? 2 : 1));
        const width = (field[r]! - field[l]!) / (wide * (i > 0 && i < COLUMNS - 1 ? 2 : 1));
        const rises = speed[m + 1]!;
        push[m] =
          along * ((field[l]! - 2 * x + field[r]!) * wx + (field[d]! - 2 * x + field[u]!) * wy) -
          narrow.back * x - narrow.calm * speed[m]! - narrow.by * Math.max(length, 0) * (across(i) - 0.5) * aspect;
        push[m + 1] = along * ((field[l + 1]! - 2 * y + field[r + 1]!) * wx + (field[d + 1]! - 2 * y + field[u + 1]!) * wy) + hold * (goal - y) - draw.calm * rises;
        const lifts = ripple.air * Math.min(Math.abs(rises), 5) * (0.35 + 0.65 * v);
        push[m + 2] = out * ((field[l + 2]! - 2 * z + field[r + 2]!) * wx + (field[d + 2]! - 2 * z + field[u + 2]!) * wy) + ripple.back * (lifts - z) - ripple.calm * speed[m + 2]!;
        field[k + 3] = Math.hypot(length, width, (field[r + 1]! - field[l + 1]!) / (2 * wide));
      }
    }
    let stir = 0;
    const rest = on ? 1 : AWAY;
    for (let n = 0; n < COLUMNS * ROWS; n++) {
      for (let axis = 0; axis < 3; axis++) {
        const faster = (speed[n * 3 + axis]! += push[n * 3 + axis]! * h);
        const now = (field[n * 4 + axis]! += faster * h);
        stir = Math.max(stir, Math.abs(faster) * 0.05, Math.abs(axis === 1 ? now - rest : now));
      }
    }
    return stir;
  }
}

/** Where a point of the grid lies in the window when the sheet is in place. */
const across = (i: number) => (i / (COLUMNS - 1) - 0.5) * WIDE + 0.5;
const upwards = (j: number) => (j / (ROWS - 1)) * (1 + BELOW + ABOVE) - BELOW;

const weights = (t: number) => {
  const s = 1 - t;
  return [(s * s * s) / 6, (4 - 6 * t * t + 3 * t * t * t) / 6, (4 - 6 * s * s + 3 * s * s * s) / 6, (t * t * t) / 6] as const;
};
const slopes = (t: number) => {
  const s = 1 - t;
  return [(-s * s) / 2, (3 * t * t - 4 * t) / 2, (1 + 2 * t - 3 * t * t) / 2, (t * t) / 2] as const;
};
