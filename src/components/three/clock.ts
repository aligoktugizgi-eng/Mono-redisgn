import type { WebGLRenderer } from "three";

/** Seconds from one frame to the next while nothing holds the page up, and the frames it was last found in. */
let shortest = Infinity;
let listening = false;

/** Finds out how often this screen takes a new picture. That shows as soon as the page is calm for a moment. */
function listen() {
  if (listening || shortest < 1 / 58) return;
  listening = true;
  let times: number[] = [];
  const next = (time: number) => {
    times.push(time);
    if (times.length > 10) {
      const waits = times.slice(1).map((one, i) => one - times[i]!);
      shortest = Math.min(shortest, waits.sort((a, b) => a - b)[5]! / 1000);
      times = [];
    }
    if (shortest < 1 / 58) listening = false;
    else requestAnimationFrame(next);
  };
  requestAnimationFrame(next);
}

/**
 * Seconds for which the screen shows each picture. A television on a computer often takes only 30 of them a second, and then a
 * scene has twice the time. Never less than a sixtieth: more pictures than that are welcome, but nothing is given up for them.
 */
export const beat = () => (shortest < 1 ? Math.max(1 / 60, shortest) : 1 / 60);

/** From EXT_disjoint_timer_query_webgl2, which the types of the browser leave out. */
interface Timer {
  readonly TIME_ELAPSED_EXT: number;
  readonly GPU_DISJOINT_EXT: number;
}

/**
 * Asks the graphics card how long it works on a picture. The time from one picture to the next does not tell: with a page
 * that is still loading, or a browser that saves power, a fast card looks just like a slow one.
 *
 * Chrome and Edge on computers pass the answer on. Elsewhere `tells` is false and `read` never has one.
 */
export class Clock {
  readonly tells: boolean;
  private readonly context: WebGL2RenderingContext;
  private readonly timer: Timer | null;
  /** The question the card has not answered yet. One at a time. */
  private asked?: WebGLQuery;

  constructor(gl: Pick<WebGLRenderer, "getContext">) {
    this.context = gl.getContext() as WebGL2RenderingContext;
    this.timer = this.context.getExtension("EXT_disjoint_timer_query_webgl2") as Timer | null;
    this.tells = Boolean(this.timer);
    listen();
  }

  /** Draws, and has the card take its time if it is free to. */
  measure(draw: () => void) {
    const { context, timer } = this;
    if (!timer || this.asked) return draw();
    this.asked = context.createQuery();
    context.beginQuery(timer.TIME_ELAPSED_EXT, this.asked);
    draw();
    context.endQuery(timer.TIME_ELAPSED_EXT);
  }

  /** Seconds of work on one of the last pictures, once for each answer. */
  read() {
    const { context, timer, asked } = this;
    if (!timer || !asked || !context.getQueryParameter(asked, context.QUERY_RESULT_AVAILABLE)) return;
    const time: number = context.getQueryParameter(asked, context.QUERY_RESULT);
    // The card has changed its speed meanwhile, or done something else.
    const torn = context.getParameter(timer.GPU_DISJOINT_EXT);
    context.deleteQuery(asked);
    this.asked = undefined;
    return torn || !time ? undefined : time / 1e9;
  }
}
