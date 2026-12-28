import clsx from "clsx";
import Image from "next/image";
import { partners } from "@/lib/partners";
import type { PartnerId } from "@/lib/routes";

/** The mark of a product line, in one tone. Logos of every shape get about the same visual weight. */
export function PartnerLogo({ id, name, className }: { id: PartnerId; name: string; className?: string }) {
  const [width, height] = partners[id].logo;
  // Equal area, not equal height: a square mark would look twice as large as a long one.
  const scale = Math.sqrt((width / height) * 0.235);
  return (
    <Image
      src={`/photos/logos/${id}.webp`}
      width={width}
      height={height}
      alt={name}
      sizes="12rem"
      style={{ width: `calc(var(--logo, 8.5rem) * ${scale.toFixed(3)})` }}
      className={clsx("h-auto max-w-full", className)}
    />
  );
}
