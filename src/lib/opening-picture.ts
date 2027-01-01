import { getImageProps } from "next/image";
import { systemIds, type SystemId } from "./floor-systems";
import type { Service } from "./routes";

/** The hall: down the aisle, at the dock door, and with its floor being worked on. The last two, before and after. */
type HallPicture = "aisle" | "dock" | "dock-open" | Service | `${Service}-done`;
/** "range" shows all systems in one film. */
export type OpeningPicture = HallPicture | "range" | SystemId;

type Sizes = Record<"wide" | "tall", readonly [number, number]>;

/** Pixels in the files, rendered by assets/hero and assets/floor. */
const hall: Sizes = { wide: [2560, 1440], tall: [1280, 1920] };
const system: Sizes = { wide: [2400, 1400], tall: [1200, 2000] };
const scene: Sizes = { wide: [1920, 1120], tall: [960, 1600] };
const plan: Sizes = { wide: [2560, 1600], tall: [900, 1700] };
const apart: Sizes = { wide: [2400, 1350], tall: [1200, 1500] };

export type Framing = Record<"wide" | "tall", ReturnType<typeof getImageProps>["props"]>;

function framed(name: string, sizes: Sizes, priority: boolean): Framing {
  const crop = (shape: keyof Sizes) => {
    const [width, height] = sizes[shape];
    return getImageProps({ alt: "", sizes: "100vw", priority, src: `/images/${name}-${shape}.webp`, width, height }).props;
  };
  return { wide: crop("wide"), tall: crop("tall") };
}

/** The picture at the top of a page, framed separately for wide and for upright screens. */
export const openingPicture = (name: OpeningPicture) =>
  framed(name, name === "range" || systemIds.some((id) => id === name) ? system : hall, true);

/** A photograph from /photos at the top of a page. An upright screen shows a slice of it, so it loads more than its own width. */
export function openingPhoto(name: string): Framing {
  const crop = (sizes: string) => getImageProps({ alt: "", sizes, priority: true, src: `/photos/${name}.webp`, width: 2508, height: 1412 }).props;
  // An upright crop shows less than half of the picture's width. Phones take two points per pixel of it, which their eyes cannot tell from
  // three and which arrives a third sooner.
  return { wide: crop("100vw"), tall: crop("(max-width: 30rem) 150vw, 220vw") };
}

/** The pictures that follow it in a film, counted from 1. In the film of all systems, these are the ones their pages open with. */
export const scenePicture = (film: SystemId | "range", at: number) =>
  film === "range" ? framed(systemIds[at - 1] ?? systemIds[0], system, false) : framed(`${film}-${at}`, scene, false);

/** The coating with its layers apart, from where the drawing on the MonoDizayn page shows it. */
export const apartPicture = () => framed("floor-apart", apart, false);

/** All floors in the list on one plan, on the references page. The low one is for the windows of most computers. */
export const planPicture = () => ({
  ...framed("plan", plan, false),
  low: getImageProps({ alt: "", sizes: "100vw", src: "/images/plan-low.webp", width: 2880, height: 1440 }).props,
});

/** Concrete in the hall, half under its coat, on the home page. */
export const pourPicture = () => framed("pour", { wide: [2880, 1440], tall: [1500, 2400] }, false);

/** The finished hall at night, behind the call to action at the end of every page. */
export const closingPicture = () => framed("closing", { wide: [2880, 1200], tall: [1500, 2000] }, false);
