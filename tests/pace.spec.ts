import { expect, test } from "@playwright/test";
import { Pace } from "../src/components/three/pace";

/** A device to draw on, as far as `Pace` can tell. Times are in seconds. */
interface Device {
  /** Pictures a second its screen shows. */
  screen: number;
  /** Work on a picture at the first number of pixels. */
  work: number;
  /** Whether the browser passes on how long the card works. */
  tells?: boolean;
  /** How many times as long the card takes while it has little to do. */
  nap?: number;
  /** The most, the least and the screen's own pixels, compared with the start. */
  limits?: [most: number, least?: number, full?: number];
  /** Seconds the page needs for something else at this moment. */
  page?: (now: number) => number;
}

/** Draws for a while and returns where the sharpness went. */
function draw({ screen, work, tells = false, nap = 1, limits = [1.5, 0.6, 1], page = () => 0 }: Device, seconds = 60) {
  const pace = new Pace(...limits);
  const steps: { at: number; share: number }[] = [];
  let lost = false;
  let late = 0;
  let awake = 0;
  const beat = Math.max(1 / 60, 1 / screen);
  for (let now = 0, i = 0; now < seconds && !lost; i += 1) {
    const card = work * pace.share ** 2 * (nap + (1 - nap) * awake);
    const time = Math.max(1, Math.ceil(Math.max(card, page(now)) * screen - 1e-6)) / screen;
    now += time;
    if (time > beat * 1.2) late += time;
    // Busy for half of the time, it wakes up within half a second. Without much to do, it dozes off again.
    awake = Math.min(1, Math.max(0, awake + (card / time > 0.5 ? time * 2 : card / time < 0.1 ? -time / 2 : 0)));
    const change = pace.note(time, tells && i % 3 === 0 ? card : undefined, beat);
    if (change === "changed") steps.push({ at: now, share: pace.share });
    lost = change === "lost";
  }
  return { share: pace.share, steps, lost, late, last: steps.at(-1)?.at ?? 0 };
}

/** Loading and building shaders: long waits, one after the other. */
const loading = (until: number, usual = 0) => (now: number) => (now < until && Math.floor(now * 7) % 2 === 0 ? 0.16 : usual);

test.describe("sharpness of the live 3D", () => {
  test("a fast card draws the sharpest picture within two seconds", () => {
    for (const screen of [60, 144, 240]) {
      const { share, last, steps } = draw({ screen, work: 0.0007, tells: true, limits: [2, 0.6, 1] });
      expect(share).toBeGreaterThan(1.7);
      expect(last).toBeLessThan(3);
      expect(steps.length).toBeLessThan(5);
    }
  });

  test("a page that is still loading does not make it blurred", () => {
    for (const tells of [true, false])
      for (const screen of [60, 120, 240]) {
        const { share } = draw({ screen, work: 0.0012, tells, page: loading(5) });
        expect(share).toBeGreaterThanOrEqual(1.2);
      }
  });

  test("neither does a browser that saves power", () => {
    for (const tells of [true, false]) {
      const { share, lost } = draw({ screen: 30, work: 0.002, tells, page: loading(4) });
      expect(lost).toBe(false);
      expect(share).toBeGreaterThanOrEqual(1);
    }
  });

  test("a screen with 30 pictures a second leaves twice the time for each", () => {
    for (const tells of [true, false]) {
      const { share, steps, late } = draw({ screen: 30, work: 0.021, tells, limits: [1.5, 0.6, 1.5] });
      expect(share).toBeGreaterThanOrEqual(1);
      expect(Math.min(1, ...steps.map((step) => step.share))).toBe(1);
      expect(late).toBeLessThan(4);
    }
  });

  test("a card that was half asleep gets its pixels back", () => {
    for (const screen of [30, 60, 144]) {
      const { share, last, steps } = draw({ screen, work: 0.0025, nap: 12, tells: true, limits: [1.7, 0.6, 1.7] });
      expect(share).toBeGreaterThan(1.6);
      expect(last).toBeLessThan(6);
      expect(steps.length).toBeLessThan(6);
    }
  });

  test("before it is shown, a scene goes straight to its sharpest", () => {
    const pace = new Pace(1.7, 0.6, 1.7);
    expect(pace.rehearse(0.003, 1 / 60)).toBe("changed");
    expect(pace.share).toBeCloseTo(1.7);
    expect(pace.rehearse(0.003 * 1.7 ** 2, 1 / 60)).toBe("same");
    // One slow answer may come from a card that is still loading, so nothing is taken away yet.
    expect(new Pace(1.7).rehearse(0.05, 1 / 60)).toBe("same");
  });

  test("a slow card gets as many pixels as it can draw in time", () => {
    for (const tells of [true, false]) {
      const { share, late, lost, steps } = draw({ screen: 60, work: 0.026, tells });
      expect(lost).toBe(false);
      expect(share).toBeGreaterThan(0.6);
      expect(0.026 * share ** 2).toBeLessThan(1 / 60);
      // Trying again gets rare, so it hardly shows.
      expect(late).toBeLessThan(6);
      expect(steps.filter(({ at }) => at > 30).length).toBeLessThan(5);
    }
  });

  test("pixels for clean edges never cost a frame", () => {
    for (const tells of [true, false]) {
      const { share, late } = draw({ screen: 60, work: 0.0125, tells });
      expect(share).toBeGreaterThanOrEqual(1);
      expect(late).toBeLessThan(1.5);
    }
  });

  test("a device that is far too slow gets the still picture", () => {
    expect(draw({ screen: 60, work: 0.19, tells: true }).lost).toBe(true);
    expect(draw({ screen: 60, work: 0.19 }).lost).toBe(true);
    expect(draw({ screen: 60, work: 0.002, tells: true, page: () => 0.09 }).lost).toBe(true);
  });
});
