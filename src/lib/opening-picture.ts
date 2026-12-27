import { getImageProps } from "next/image";
import type { SystemId } from "./floor-systems";

export type OpeningPicture = "aisle" | SystemId;

/** Pixels in the files, rendered by assets/hero and assets/floor. */
const aisle = { wide: [1920, 1080], tall: [960, 1440] } as const;
const system = { wide: [2400, 1120], tall: [1200, 1800] } as const;

/** The picture at the top of a page, framed separately for wide and for upright screens. */
export function openingPicture(name: OpeningPicture) {
  const size = name === "aisle" ? aisle : system;
  const framed = (crop: "wide" | "tall") => {
    const [width, height] = size[crop];
    return getImageProps({ alt: "", sizes: "100vw", priority: true, src: `/images/${name}-${crop}.webp`, width, height }).props;
  };
  return { wide: framed("wide"), tall: framed("tall") };
}
