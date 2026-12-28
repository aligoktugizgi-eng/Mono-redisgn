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
 * Whether the frame just drawn holds a picture. Some devices take every step without complaint and still show black.
 * Reading it back makes the browser wait for the chip, so this is for the first frame only, behind the still picture.
 */
export function shows(gl: WebGLRenderer) {
  const context = gl.getContext();
  const { drawingBufferWidth: width, drawingBufferHeight: height } = context;
  const line = new Uint8Array(width * 4);
  return [0.35, 0.5, 0.65].some((at) => {
    context.readPixels(0, Math.round(height * at), width, 1, context.RGBA, context.UNSIGNED_BYTE, line);
    // The page around the picture is darker than this.
    return line.some((value, i) => i % 4 < 3 && value > 40);
  });
}
