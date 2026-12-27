import type { PerspectiveCamera } from "three";

/**
 * The still pictures and the live scene share one camera. Copying the lens,
 * the lens shift and the CSS object-fit crop makes both line up to the pixel,
 * so the canvas can fade in over the picture without a jump.
 */
export interface Framing {
  width: number;
  height: number;
  /** Tangent of half the vertical field of view. */
  tanV: number;
  shiftX: number;
  shiftY: number;
  /** CSS object-position, as fractions. */
  posX: number;
  posY: number;
}

export const framings = {
  wide: { width: 1920, height: 1080, tanV: (18 / 22) * (9 / 16), shiftX: -0.2, shiftY: 0, posX: 0.5, posY: 0.45 },
  tall: { width: 960, height: 1440, tanV: 18 / 24, shiftX: 0, shiftY: -0.25, posX: 0.5, posY: 0.4 },
} satisfies Record<string, Framing>;

export const cameraHome = { x: 0, y: 1.25, z: 2.2 } as const;

export function applyFraming(camera: PerspectiveCamera, framing: Framing, width: number, height: number) {
  const scale = Math.max(width / framing.width, height / framing.height);
  const cropW = width / scale;
  const cropH = height / scale;
  camera.fov = (Math.atan(framing.tanV) * 360) / Math.PI;
  camera.aspect = framing.width / framing.height;
  camera.setViewOffset(
    framing.width,
    framing.height,
    (framing.width - cropW) * framing.posX + framing.shiftX * framing.width,
    (framing.height - cropH) * framing.posY - framing.shiftY * framing.height,
    cropW,
    cropH,
  );
}
