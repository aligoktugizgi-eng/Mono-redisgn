import { useGLTF, useTexture } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import type { Quality } from "@/lib/three-support";
import type { Surfaces } from "./materials";
import { buildFloor, surfaceFiles } from "./model";

const settings = {
  low: { size: "-sm", anisotropy: 4, clear: false },
  high: { size: "", anisotropy: 8, clear: true },
} satisfies Record<Quality, object>;

/** Loads the floor model, dressed as the first system. Suspends until everything is there. */
export function useFloor(quality: Quality) {
  const { size, anisotropy, clear } = settings[quality];
  // Second and third arguments: no Draco, Meshopt decoder bundled with the page.
  const model = useGLTF("/models/floor.glb", false, true);
  const surfaces: Surfaces = useTexture(useMemo(() => surfaceFiles(size), [size]));
  const floor = useMemo(() => buildFloor(model.scene, surfaces, anisotropy, clear), [model, surfaces, anisotropy, clear]);
  useEffect(() => () => floor.dispose(), [floor]);
  return floor;
}
