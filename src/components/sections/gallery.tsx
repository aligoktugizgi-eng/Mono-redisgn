import clsx from "clsx";
import { Lamp, Reveal } from "@/components/motion/marks";
import { Photo } from "@/components/ui/photo";

/** Where each picture stands on a grid of twelve columns, by how many there are. */
const layouts: Record<number, string[]> = {
  3: ["lg:col-span-7 lg:row-span-2 aspect-4/3 lg:aspect-auto", "lg:col-span-5 aspect-4/3", "lg:col-span-5 aspect-4/3"],
  4: ["lg:col-span-7 aspect-16/10", "lg:col-span-5 aspect-4/3 lg:aspect-auto", "lg:col-span-5 aspect-4/3 lg:aspect-auto", "lg:col-span-7 aspect-16/10"],
  6: ["lg:col-span-4 aspect-square", "lg:col-span-4 aspect-square", "lg:col-span-4 aspect-square", "lg:col-span-4 aspect-square", "lg:col-span-4 aspect-square", "lg:col-span-4 aspect-square"],
};

/** Pictures laid like slabs of different size. Each is uncovered as it comes up, and drifts a little inside its frame. */
export function Gallery({ photos }: { photos: string[] }) {
  const small = photos.length === 6;
  // A wide photograph fills a square or upright frame by its height, so it needs more pixels than the frame is wide.
  const sizes = (i: number) => {
    if (small) return "(min-width: 64rem) min(66vw, 54rem), 70vw";
    return photos.length === 3 && i === 0 ? "(min-width: 64rem) min(118vw, 96rem), 100vw" : "(min-width: 64rem) min(70vw, 58rem), 100vw";
  };
  return (
    <Reveal>
      <ul className={clsx("grid gap-[3px] lg:grid-cols-12", small ? "grid-cols-2" : "sm:grid-cols-2")}>
        {photos.map((name, i) => (
          <li key={name} data-reveal="picture" className={clsx("relative isolate overflow-hidden", layouts[photos.length]?.[i])}>
            <div data-pass className="absolute inset-x-0 -inset-y-[7%]">
              <Photo name={name} sizes={sizes(i)} />
            </div>
            <Lamp />
          </li>
        ))}
      </ul>
    </Reveal>
  );
}
