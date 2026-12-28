/** Seconds per frame that still look smooth on a 60 Hz screen, with a little room for a missed one. */
const SMOOTH = 1 / 53;
/** Beyond this, a still picture is the better experience. */
const SLOW = 1 / 22;
/** Seconds the card may work on one picture: to fill the pixels a screen has, and for more of them than that. */
const WORK = 0.0125;
const LUXURY = 0.0042;
/** Looks to wait before trying again what was too much. Doubles every time. */
const PATIENCE = 8;

/** What a scene may draw. */
export interface Budget {
  /** Millions of real pixels per picture: to start with, at most, and at most with a card that says how long it works. */
  readonly pixels: readonly [start: number, most: number, known: number];
  /** Real pixels per pixel of the page, likewise. */
  readonly ratio: readonly [start: number, most: number, known: number];
}

/**
 * Between how many real pixels per pixel of the page a scene can choose on this screen, and how many the screen can show
 * compared with the start. `million` is the area of the scene. Screens with large pixels get more than that, for clean
 * edges: twice as many per side make every pixel the average of four, and the card has to say that it has the time.
 */
export function reach(million: number, { pixels, ratio }: Budget, tells: boolean) {
  const real = window.devicePixelRatio || 1;
  const fill = (most: number) => Math.sqrt(most / million);
  const start = Math.min(real, ratio[0], fill(pixels[0]));
  const most = Math.max(start, Math.min(Math.max(real, tells ? 2 : 1.5), ratio[tells ? 2 : 1], fill(pixels[tells ? 2 : 1])));
  return { start, most, full: real / start };
}

/**
 * Finds the sharpest picture a device can draw in time.
 *
 * Some browsers pass on how long the graphics card works on a picture, see `Clock`. Then the sharpness follows from that.
 *
 * Everywhere else it is found by trying. A scene starts with a careful number of pixels. While frames come in time it gets
 * more, step by step. When they do not, it gets half as many, and climbs again to just below what failed. So the sharpness
 * settles instead of swinging. Where fewer pixels change nothing, something else sets the pace, such as a phone that saves
 * power, and the picture stays sharp.
 *
 * More pixels than the screen has are for clean edges only. They stay as long as they cost no time at all.
 */
export class Pace {
  /** Real pixels per side, compared with the start. */
  share = 1;
  /** Seconds of each frame since the last look, and of the card's work on some of them. */
  private readonly frames: number[] = [];
  private readonly works: number[] = [];
  /** Frames to leave out, since a change costs time itself. */
  private skip = 4;
  /** Looks in a row at which all was well, or far too slow. */
  private good = 0;
  private bad = 0;
  /** A pace that more or fewer pixels do not change. */
  private given = 0;
  private before?: { share: number; time: number };
  /** The most that has not failed yet. */
  private most: number;
  /** Quiet looks at that limit, and how many of them it takes to try beyond it again. */
  private calm = 0;
  private patience = PATIENCE;

  /** The most and the least it may be, compared with the start, and where the screen has no more pixels to show. */
  constructor(
    private limit = 1,
    private readonly least = 0.6,
    private readonly full = Infinity,
  ) {
    this.most = limit;
  }

  /** Allows more than at first, once a card turns out to say how long it works. */
  raise(limit: number) {
    if (limit > this.limit) this.limit = this.most = limit;
  }

  /** Takes the seconds since the last frame, and those the card worked on a picture if it has just said so. */
  note(seconds: number, work?: number): "same" | "changed" | "lost" {
    const { frames, works } = this;
    if (seconds > 0.25) {
      // The page was away, or the scene has just woken up.
      frames.length = works.length = 0;
      return "same";
    }
    if (this.skip > 0) {
      this.skip -= 1;
      return "same";
    }
    frames.push(seconds);
    if (work) works.push(work);
    if (frames.length < 8 || sum(frames) < 0.5) return "same";
    // A slow card is slow every time. Single hiccups come from elsewhere on the page.
    const middle = median(frames);
    const usual = frames.filter((one) => one < middle * 3);
    const time = sum(usual) / usual.length;
    const change = works.length > 2 ? this.weigh(time, median(works)) : this.judge(time);
    frames.length = works.length = 0;
    // What was too much while the page was loading may well be fine by now. More than the screen can show gets one more try.
    const most = this.patience > PATIENCE ? Math.min(this.limit, this.full) : this.limit;
    if (change === "same" && this.bad === 0 && this.share > this.most * 0.98 && this.most < most && ++this.calm >= this.patience) {
      this.calm = 0;
      this.patience *= 2;
      this.most = Math.min(most, this.most * 1.25);
    }
    return change;
  }

  /** With the card's own word there is nothing to try out. */
  private weigh(time: number, work: number) {
    const { share, full, least } = this;
    this.before = undefined;
    // Even with a fast card, a page can be too slow for moving pictures.
    if (time > SLOW && ++this.bad >= 6) return "lost";
    if (time <= SLOW) this.bad = 0;
    const luxury = Math.min(LUXURY, time * 0.65);
    const extra = share > full * 1.01;
    if (extra ? work > luxury * 1.2 : work > WORK * 1.2 && time > SMOOTH) {
      const less = Math.max(share * Math.sqrt(((extra ? luxury : WORK) * 0.95) / work), extra ? full : least);
      if (less > share * 0.97) return "same";
      this.most = less;
      return this.go(less);
    }
    const within = (room: number) => share * Math.sqrt((room * 0.85) / work);
    const more = Math.min(this.most, Math.max(Math.min(within(WORK), full), within(luxury)));
    // A resting card runs slowly and speeds up with the work, so what comes next is seen after each step.
    return more > share * 1.06 ? this.go(Math.min(more, share * 1.6)) : "same";
  }

  private judge(time: number) {
    const { share, before, full, given } = this;
    const steady = time <= Math.max(SMOOTH, given * 1.2);
    if (before && before.share < share && (steady ? share > full && time > before.time * 1.12 : true)) {
      // One step too many.
      this.most = before.share;
      return this.go(before.share);
    }
    if (steady) {
      this.before = undefined;
      this.bad = 0;
      return share < this.most * 0.99 && ++this.good >= 3 ? this.go(share * 1.2, time) : "same";
    }
    this.good = 0;
    if (before && time > before.time * 0.93 && time <= SLOW) {
      // Fewer pixels did not help.
      this.given = Math.max(before.time, time);
      this.most = Math.max(before.share, Math.min(full, this.limit));
      return this.go(before.share);
    }
    // One slow look can be the page around it.
    if (++this.bad < 2) return "same";
    if (share > this.least) {
      this.most = share * 0.95;
      return this.go(share * 0.7, time);
    }
    return time > SLOW && this.bad >= 5 ? "lost" : "same";
  }

  private go(share: number, time?: number) {
    this.before = time === undefined ? undefined : { share: this.share, time };
    this.share = Math.min(Math.max(share, this.least), this.most);
    this.good = this.calm = 0;
    // A step down is judged at the next look, not two looks later.
    this.bad = time !== undefined && share < this.before!.share ? 1 : 0;
    this.skip = 4;
    return "changed" as const;
  }
}

const sum = (list: readonly number[]) => list.reduce((all, one) => all + one, 0);
const median = (list: readonly number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]!;
