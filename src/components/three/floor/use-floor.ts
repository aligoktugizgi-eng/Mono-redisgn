import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import type { Quality } from "@/lib/three-support";
import { usePictures } from "../settle";
import { buildFloor, surfaceFiles } from "./model";

const files = { low: surfaceFiles("-sm"), high: surfaceFiles("") };
const settings = {
  low: { anisotropy: 4, clear: false },
  high: { anisotropy: 8, clear: true },
} satisfies Record<Quality, object>;

/** Loads the floor model, dressed as the first system, and the pictures of its surfaces. Suspends until everything is there. */
export function useFloor(quality: Quality) {
  const { anisotropy, clear } = settings[quality];
  // Second and third arguments: no Draco, Meshopt decoder bundled with the page.
  const model = useGLTF("/models/floor.glb", false, true);
  const surfaces = usePictures(files[quality]);
  const floor = useMemo(() => buildFloor(model.scene, surfaces, anisotropy, clear), [model, surfaces, anisotropy, clear]);
  useEffect(() => () => floor.dispose(), [floor]);
  return { floor, pictures: Object.values(surfaces) };
}
