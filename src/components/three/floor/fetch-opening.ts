import type { SystemId } from "@/lib/floor-systems";
import { openingPicture } from "@/lib/opening-picture";
import { avif } from "@/lib/picture-loader";

/** Kept, so the browser has no reason to forget them. */
const fetched = new Map<SystemId, HTMLImageElement>();

/** Gets the picture a system's own page opens with, before a change of page (page-turn.ts) that leads straight into it. */
export function fetchOpening(system: SystemId) {
  if (fetched.has(system)) return;
  const { wide, tall } = openingPicture(system);
  const { src, srcSet = "", sizes = "" } = window.matchMedia("(orientation: landscape)").matches ? wide : tall;
  const picture = new Image();
  document.createElement("picture").append(Object.assign(document.createElement("source"), { type: "image/avif", sizes, srcset: avif(srcSet) ?? "" }), picture);
  Object.assign(picture, { sizes, srcset: srcSet, src });
  fetched.set(system, picture);
}
