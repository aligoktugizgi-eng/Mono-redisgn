import type { WebGLRenderer } from "three";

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

  constructor(gl: WebGLRenderer) {
    this.context = gl.getContext() as WebGL2RenderingContext;
    this.timer = this.context.getExtension("EXT_disjoint_timer_query_webgl2") as Timer | null;
    this.tells = Boolean(this.timer);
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
