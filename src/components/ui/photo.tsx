import clsx from "clsx";
import { photoFocus } from "@/lib/photos";
import { Picture } from "./picture";

interface PhotoProps {
  /** File in /photos, made by assets/photos/prepare.py. */
  name: string;
  /** What it shows, for screen readers. Leave it out where the text beside it says the same. */
  alt?: string;
  /** Width of the whole photo on screen, as for the sizes attribute of an image. In a tall box that is more than the box is wide. */
  sizes: string;
  /** Loads even while something covers it. */
  eager?: boolean;
  className?: string;
}

/** Fills the nearest positioned box. */
export function Photo({ name, alt = "", sizes, eager, className }: PhotoProps) {
  return (
    <Picture
      src={`/photos/${name}.webp`}
      alt={alt}
      fill
      sizes={sizes}
      loading={eager ? "eager" : undefined}
      style={{ objectPosition: photoFocus[name] }}
      className={clsx("object-cover", className)}
    />
  );
}
