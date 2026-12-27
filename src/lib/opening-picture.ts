import { getImageProps } from "next/image";
import type { SystemId } from "./floor-systems";

export type OpeningPicture = "aisle" | SystemId;

type Sizes = Record<"wide" | "tall", readonly [number, number]>;

/** Pixels in the files, rendered by assets/hero and assets/floor. */
const aisle: Sizes = { wide: [1920, 1080], tall: [960, 1440] };
const system: Sizes = { wide: [2400, 1400], tall: [1200, 2000] };
const scene: Sizes = { wide: [1600, 933], tall: [800, 1333] };

function framed(name: string, sizes: Sizes, priority: boolean) {
  const crop = (shape: keyof Sizes) => {
    const [width, height] = sizes[shape];
    return getImageProps({ alt: "", sizes: "100vw", priority, src: `/images/${name}-${shape}.webp`, width, height }).props;
  };
  return { wide: crop("wide"), tall: crop("tall") };
}

/** The picture at the top of a page, framed separately for wide and for upright screens. */
export const openingPicture = (name: OpeningPicture) => framed(name, name === "aisle" ? aisle : system, true);

/** The pictures that follow it on a floor system's own page, counted from 1. */
export const scenePicture = (name: SystemId, at: number) => framed(`${name}-${at}`, scene, false);
