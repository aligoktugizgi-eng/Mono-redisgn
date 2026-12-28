/** Seconds per frame that still look smooth on a 60 Hz screen, with a little room for a missed one. */
const SMOOTH = 1 / 53;
/** Beyond this, a still picture is the better experience. */
const SLOW = 1 / 22;

/**
 * Finds the sharpest picture a device can draw in time, by trying.
 *
 * A scene starts with a careful number of pixels. While frames come in time it gets more, step by step. When they
 * do not, it gets half as many, and climbs again to just below what failed. So the sharpness settles instead of
 * swinging. Where fewer pixels change nothing, something else sets the pace, such as a phone that saves power,
 * and the picture stays sharp.
 *
 * More pixels than the screen has are for clean edges only. They stay as long as they cost no time at all.
 */
export class Pace {
  /** Real pixels per side, compared with the start. */
  share = 1;
  /** Seconds of each frame since the last look. */
  private frames: number[] = [];
  /** Frames to leave out, since a change costs time itself. */
  private skip = 4;
  /** Looks in a row at which all was well, or far too slow. */
  private good = 0;
  private bad = 0;
  /** A pace that more or fewer pixels do not change. */
  private given = 0;
  private before?: { share: number; time: number };

  /** The most and the least it may be, compared with the start, and where the screen has no more pixels to show. */
  constructor(
    private most = 1,
    private readonly least = 0.6,
    private readonly full = Infinity,
  ) {}

  /** Takes the seconds since the last frame. */
  note(seconds: number): "same" | "changed" | "lost" {
    const { frames } = this;
    // The page was away, or the scene has just woken up.
    if (seconds > 0.25) frames.length = 0;
    else if (this.skip > 0) this.skip -= 1;
    else frames.push(seconds);
    if (frames.length < 8 || frames.reduce((sum, one) => sum + one) < 0.5) return "same";
    // Single hiccups come from elsewhere on the page.
    frames.sort((a, b) => a - b).length = Math.ceil(frames.length * 0.9);
    const time = frames.reduce((sum, one) => sum + one) / frames.length;
    frames.length = 0;
    return this.judge(time);
  }

  private judge(time: number) {
    const { share, before } = this;
    if (before && before.share < share && share > this.full && time > before.time * 1.12) {
      this.most = before.share;
      return this.go(before.share);
    }
    if (time <= Math.max(SMOOTH, this.given * 1.2)) {
      this.before = undefined;
      this.bad = 0;
      return time <= SMOOTH && share < this.most && ++this.good >= 3 ? this.go(share * 1.2, time) : "same";
    }
    this.good = 0;
    if (before && before.share < share) {
      // One step too many.
      this.most = before.share;
      return this.go(before.share);
    }
    if (before && time > before.time * 0.93 && time <= SLOW) {
      // Fewer pixels did not help.
      this.given = before.time;
      this.most = before.share;
      return this.go(before.share);
    }
    if (share > this.least) {
      this.most = share * 0.95;
      return this.go(share * 0.7, time);
    }
    return time > SLOW && ++this.bad >= 4 ? "lost" : "same";
  }

  private go(share: number, time?: number) {
    this.before = time === undefined ? undefined : { share: this.share, time };
    this.share = Math.min(Math.max(share, this.least), this.most);
    this.good = 0;
    this.skip = 4;
    return "changed" as const;
  }
}
