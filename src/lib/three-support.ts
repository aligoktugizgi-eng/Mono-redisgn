export type Quality = "low" | "high";

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Decides whether this device should get live 3D, and at which quality.
 * Returns null when the static picture is the better experience.
 */
export function detectQuality(): Quality | null {
  detected ??= { quality: detect() };
  return detected.quality;
}

let detected: { quality: Quality | null } | undefined;

function detect(): Quality | null {
  const device = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  if (device.connection?.saveData || /2g|3g/.test(device.connection?.effectiveType ?? "")) return null;
  if ((device.deviceMemory ?? 8) <= 2) return null;

  // Refuses software rendering, which would be slow and hot.
  const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  const canRenderHdr = gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float");
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  if (!canRenderHdr) return null;

  // An iPad Pro draws as fast as a good laptop, but Safari reports few cores and hides which chip it has.
  if (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) >= 834 && window.devicePixelRatio >= 2) return "high";
  const phone = window.matchMedia("(pointer: coarse), (max-width: 63.99rem)").matches;
  return phone || navigator.hardwareConcurrency <= 4 ? "low" : "high";
}
