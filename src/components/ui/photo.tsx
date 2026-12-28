import clsx from "clsx";
import Image from "next/image";

interface PhotoProps {
  /** File in /photos, made by assets/photos/prepare.py. */
  name: string;
  /** What it shows, for screen readers. Leave it out where the text beside it says the same. */
  alt?: string;
  /** Width of the whole photo on screen, as for the sizes attribute of an image. In a tall box that is more than the box is wide. */
  sizes: string;
  priority?: boolean;
  /** Loads even while something covers it. */
  eager?: boolean;
  className?: string;
}

/** Fills the nearest positioned box. */
export function Photo({ name, alt = "", sizes, priority, eager, className }: PhotoProps) {
  return <Image src={`/photos/${name}.webp`} alt={alt} fill sizes={sizes} priority={priority} loading={eager ? "eager" : undefined} className={clsx("object-cover", className)} />;
}
