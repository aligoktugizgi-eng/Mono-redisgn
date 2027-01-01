import { gsap } from "@/lib/gsap";
import type { Quality } from "@/lib/three-support";
import { beat, Clock } from "../clock";
import { Pace, reach, type Budget } from "../pace";
import { shows } from "../safety";
import { Coat, type Shape } from "./coat";

const budgets = {
  high: { pixels: [3, 5.8, 8.4], ratio: [1.5, 2, 3] },
  low: { pixels: [1, 1.9, 1.9], ratio: [1.5, 2, 2] },
} as const satisfies Record<Quality, Budget>;

/** Seconds the coat lags behind the scrolling, as thick as it is, and until its surface has calmed down. */
const [HEAVY, CALMS] = [0.16, 0.85];
/** How far the window may still be from its place when the coat sets off, and how long the finished floor stays, in windows. */
const [EARLY, STAYS] = [0.12, 0.16];

/**
 * Coats the floor as far as the page has been scrolled, and takes the coat back on the way up. Resolves once the floor
 * shows, and returns what takes it all away again.
 */
export async function pour(section: HTMLElement, view: HTMLElement, canvas: HTMLCanvasElement, shape: Shape, quality: Quality, live: () => void, onLost: () => void) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) return;
  const undo: (() => void)[] = [];
  let gone = false;
  const stop = () => {
    if (gone) return;
    gone = true;
    for (const step of undo.splice(0).reverse()) step();
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
  const lost = () => {
    if (gone) return;
    stop();
    onLost();
  };
  canvas.addEventListener("webglcontextlost", lost, { once: true });

  const coat = new Coat(gl, shape);
  const large = view.clientWidth * Math.min(window.devicePixelRatio, 3) > (shape === "wide" ? 1700 : 800);
  await coat.load(large ? "" : "-sm", () => !gone).catch((problem: unknown) => {
    stop();
    throw problem;
  });
  if (gone) return stop;

  const clock = new Clock({ getContext: () => gl });
  let pace = { start: 1, finds: new Pace() };
  const sharpen = () => coat.fit(view.clientWidth, view.clientHeight, pace.start * pace.finds.share);
  const place = () => {
    const { start, most, full } = reach((view.clientWidth * view.clientHeight) / 1e6, budgets[quality], clock.tells);
    pace = { start, finds: new Pace(most / start, undefined, full) };
    sharpen();
  };

  /** How much of the floor belongs under the coat, by how far the page has been scrolled. */
  const wanted = () => {
    const { top, height } = section.getBoundingClientRect();
    const window_ = view.clientHeight;
    return gsap.utils.clamp(0, 1, (window_ * EARLY - top) / (height - window_ * (1 + STAYS - EARLY)));
  };
  let done = 0;
  let stir = 0;
  let last = 0;
  let said = NaN;
  const draw = () => {
    clock.measure(() => coat.draw(done, stir));
    if (Math.abs(done - said) < 0.002) return;
    said = done;
    section.style.setProperty("--poured", done.toFixed(3));
  };
  const frame = () => {
    const now = performance.now();
    const goal = wanted();
    if (Math.abs(goal - done) < 0.0002 && stir < 0.004) {
      if (last) {
        [done, stir, last] = [goal, 0, 0];
        draw();
      }
      return;
    }
    const passed = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
    const change = last ? pace.finds.note(passed, clock.read(), beat()) : "same";
    if (change === "lost") return lost();
    if (change === "changed") sharpen();
    last = now;
    const before = done;
    done += (goal - done) * (1 - Math.exp(-passed / HEAVY));
    stir = Math.min(1, Math.max(stir * Math.exp(-passed / CALMS), Math.abs(done - before) / passed / 0.6));
    draw();
  };
  undo.push(() => gsap.ticker.remove(frame));

  place();
  done = 1;
  draw();
  if (!(await shows({ getContext: () => gl })) || gone) {
    lost();
    return stop;
  }
  done = wanted();
  draw();
  live();

  const sized = new ResizeObserver(() => {
    if (!view.clientWidth) return;
    place();
    draw();
  });
  sized.observe(view);
  const seen = new IntersectionObserver((entries) => {
    gsap.ticker.remove(frame);
    last = 0;
    if (entries.at(-1)!.isIntersecting) return void gsap.ticker.add(frame);
    [done, stir] = [wanted(), 0];
    draw();
  }, { rootMargin: "10% 0px" });
  seen.observe(section);
  undo.push(() => sized.disconnect(), () => seen.disconnect());
  return stop;
}
