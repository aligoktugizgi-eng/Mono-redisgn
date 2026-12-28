import { gsap } from "@/lib/gsap";
import type { Quality } from "@/lib/three-support";
import { beat, Clock } from "../clock";
import { Pace, reach, type Budget } from "../pace";
import { shows, watch } from "../safety";
import { finishes, type FinishName } from "./finishes";
import { Floor } from "./floor";
import { letters } from "./letters";

const budgets = {
  high: { pixels: [3.4, 5.8, 8.4], ratio: [2, 2, 3] },
  low: { pixels: [1.2, 1.9, 1.9], ratio: [2, 2, 2] },
} as const satisfies Record<Quality, Budget>;

/** Pixels of the page to a metre of floor. */
const METRE = 900;
/** Brightness as the shader counts it, from a value of a colour on the page. */
const linear = (value: number) => (value > 10 ? ((value / 255 + 0.055) / 1.055) ** 2.4 : value / 255 / 12.92);
/** Where the lamp starts above the words, and how far below them it goes out. */
const [ABOVE, BELOW] = [150, 130];

/**
 * Paints a statement on a concrete floor and takes a lamp down over it as the page scrolls, the way a finished floor is
 * looked over with a light held close to it. Resolves once the floor shows, and returns what takes it all away again.
 */
export async function inspect(root: HTMLElement, canvas: HTMLCanvasElement, quality: Quality, finish: FinishName, live: () => void, onLost: () => void) {
  const words = root.querySelector<HTMLElement>("[data-words]")!;
  const band = canvas.offsetParent as HTMLElement;
  const floor = new Floor(canvas, finishes[finish]);
  const undo: (() => void)[] = [() => floor.dispose()];
  let gone = false;
  const stop = () => {
    if (gone) return;
    gone = true;
    for (const step of undo.splice(0).reverse()) step();
  };
  const lost = () => {
    if (gone) return;
    stop();
    onLost();
  };
  watch(floor.gl, lost);
  const fine = quality === "high" ? "" : "-sm";
  await Promise.all([
    floor.compile(),
    floor.lay({ surface: `/textures/marking${fine}.avif`, grain: "/textures/marking-grain.avif", resin: "/textures/floor-resin.webp", cut: finishes[finish].stones ? `/textures/floor-polished${fine}.webp` : undefined }),
    document.fonts.ready,
  ]);
  if (gone) return stop;

  const clock = new Clock(floor.gl);
  const side = getComputedStyle(band).direction === "rtl" ? -1 : 1;
  const [red] = getComputedStyle(band).backgroundColor.match(/\d+/g)!.map(Number);
  let [width, height, start, end] = [0, 0, 0, 0];
  let pace = { start: 1, finds: new Pace() };

  /** Lays the floor under the words: from the top of the section to its end, or a little below the words. */
  const place = () => {
    const [box, text] = [band.getBoundingClientRect(), words.getBoundingClientRect()];
    const over = text.top - box.top;
    const under = Math.min(box.bottom - text.bottom, 340);
    [width, height] = [band.clientWidth, Math.round(over + text.height + under)];
    canvas.style.height = `${height}px`;
    [start, end] = [over - ABOVE, over + text.height + BELOW];
    const { start: first, most, full } = reach((width * height) / 1e6, budgets[quality], clock.tells);
    pace = { start: first, finds: new Pace(most / first, undefined, full) };
    const before = side > 0 ? text.left - box.left : box.right - text.right;
    sharpen(before);
  };
  let indent = 0;
  const sharpen = (before = indent) => {
    indent = before;
    const ratio = pace.start * pace.finds.share;
    const box = band.getBoundingClientRect();
    const drawn = letters(words, box, ratio);
    floor.paint(drawn.canvas, drawn.box);
    const text = words.getBoundingClientRect();
    const over = text.top - box.top;
    const under = height - over - text.height;
    floor.arrange({ metre: METRE, free: before + drawn.reach, side, page: linear(red!), edge: [over * 0.95, Math.min(under * 0.9, 260)] });
    floor.resize(width, height, ratio);
  };

  /** How far down the lamp belongs: it starts as the words come in, and is past them once they stand in the middle. */
  const wanted = () => {
    const { top, height: tall } = words.getBoundingClientRect();
    const share = (innerHeight * 0.86 - top) / (innerHeight * 0.38 + tall / 2);
    return start + Math.min(Math.max(share, 0), 1) * (end - start);
  };
  let lamp = 0;
  let last = 0;
  let drawn = NaN;
  const draw = () => {
    drawn = lamp;
    clock.measure(() => floor.draw(lamp, 1 - gsap.utils.clamp(0, 1, (lamp - end + BELOW - 10) / (BELOW - 20))));
  };
  const frame = () => {
    const now = performance.now();
    const passed = last ? Math.min((now - last) / 1000, 0.1) : 0;
    // It is a lamp on a long arm, so it glides on for a moment.
    lamp += (wanted() - lamp) * (last ? 1 - Math.exp(-passed / 0.14) : 0.2);
    if (Math.abs(lamp - drawn) < 0.05) return void (last = 0);
    const change = last ? pace.finds.note(passed, clock.read(), beat()) : "same";
    if (change === "lost") return lost();
    if (change === "changed") sharpen();
    last = now;
    draw();
  };
  undo.push(() => gsap.ticker.remove(frame));

  place();
  lamp = end;
  draw();
  if (!(await shows(floor.gl)) || gone) {
    lost();
    return stop;
  }
  lamp = wanted();
  draw();
  live();

  const sized = new ResizeObserver(() => {
    if (band.clientWidth === width && Math.abs(words.offsetHeight - (end - BELOW - start - ABOVE)) < 1) return;
    place();
    draw();
  });
  sized.observe(words);
  const seen = new IntersectionObserver((entries) => {
    gsap.ticker.remove(frame);
    last = 0;
    if (entries.at(-1)!.isIntersecting) gsap.ticker.add(frame);
  }, { rootMargin: "20% 0px" });
  seen.observe(band);
  undo.push(() => sized.disconnect(), () => seen.disconnect());
  return stop;
}
