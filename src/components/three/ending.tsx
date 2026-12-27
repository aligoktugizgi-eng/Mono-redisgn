"use client";

import clsx from "clsx";
import { useState } from "react";
import { Framed } from "@/components/ui/framed";
import { openingPicture, type OpeningPicture } from "@/lib/opening-picture";

/** The last picture of a film that plays by itself, for whoever cannot see it move. */
export function Ending({ picture }: { picture: OpeningPicture }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <Framed
      picture={openingPicture(picture)}
      onLoad={() => setLoaded(true)}
      className={clsx("transition-opacity duration-1000", !loaded && "opacity-0")}
    />
  );
}
