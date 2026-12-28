import clsx from "clsx";
import type { ComponentProps } from "react";
import type { Framing } from "@/lib/opening-picture";
import { Sources } from "./picture";

/** Fills its box with a picture that is framed separately for wide and for upright screens. In Arabic, wide ones are mirrored. */
export function Framed({ picture: { wide, tall }, className, ...props }: ComponentProps<"img"> & { picture: Framing }) {
  return (
    <picture>
      <Sources picture={{ wide, tall }} media="(orientation: landscape)" />
      <img
        {...tall}
        alt=""
        {...props}
        className={clsx("absolute inset-0 size-full object-cover object-[var(--focus,50%_40%)] landscape:object-[var(--focus,50%_45%)] rtl:landscape:-scale-x-100", className)}
      />
    </picture>
  );
}
