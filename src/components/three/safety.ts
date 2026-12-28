import type { WebGLRenderer } from "three";

/** Brings the still picture back when the graphics chip gives up, or cannot build one of the shaders. */
export function watch(gl: WebGLRenderer, onLost: () => void) {
  gl.domElement.addEventListener("webglcontextlost", onLost, { once: true });
  // Asking after each shader makes the page wait four times over. Visitors get one short question instead, see `settle`.
  gl.debug.checkShaderErrors = process.env.NODE_ENV === "development";
  gl.debug.onShaderError = (context, program) => {
    console.error("A shader did not build.", context.getProgramInfoLog(program));
    onLost();
  };
}

/**
 * Whether the picture just drawn holds anything. Some devices take every step without complaint and still show black.
 * To be asked right after drawing. The answer comes when the card has a moment, so the page does not stand still for it.
 */
export function shows(gl: Pick<WebGLRenderer, "getContext">) {
  const context = gl.getContext() as WebGL2RenderingContext;
  const { drawingBufferWidth: width, drawingBufferHeight: height, PIXEL_PACK_BUFFER } = context;
  const heights = [0.35, 0.5, 0.65];
  const values = new Uint8Array(width * 4 * heights.length);
  const store = context.createBuffer();
  context.bindBuffer(PIXEL_PACK_BUFFER, store);
  context.bufferData(PIXEL_PACK_BUFFER, values.length, context.STREAM_READ);
  heights.forEach((at, i) => context.readPixels(0, Math.round(height * at), width, 1, context.RGBA, context.UNSIGNED_BYTE, width * 4 * i));
  context.bindBuffer(PIXEL_PACK_BUFFER, null);
  const done = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
  context.flush();
  return new Promise<boolean>((answer) => {
    const look = () => {
      // `watch` takes care of a card that has given up.
      if (!done || context.isContextLost()) return;
      if (context.clientWaitSync(done, 0, 0) === context.TIMEOUT_EXPIRED) return void setTimeout(look, 5);
      context.bindBuffer(PIXEL_PACK_BUFFER, store);
      context.getBufferSubData(PIXEL_PACK_BUFFER, 0, values);
      context.bindBuffer(PIXEL_PACK_BUFFER, null);
      context.deleteBuffer(store);
      context.deleteSync(done);
      // The page around the picture is darker than this.
      answer(values.some((value, i) => i % 4 < 3 && value > 40));
    };
    setTimeout(look, 0);
  });
}
