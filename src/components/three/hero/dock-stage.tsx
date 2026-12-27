"use client";

import clsx from "clsx";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Framed } from "@/components/ui/framed";
import { openingPicture } from "@/lib/opening-picture";
import { FilmStage } from "../film-stage";

const DockScene = dynamic(() => import("./dock-scene"), { ssr: false });

/** The door as it stands at the end, for whoever cannot see it move. */
function Opened() {
  const [loaded, setLoaded] = useState(false);
  return (
    <Framed
      picture={openingPicture("dock-open")}
      onLoad={() => setLoaded(true)}
      className={clsx("transition-opacity duration-1000", !loaded && "opacity-0")}
    />
  );
}

/** At the top of the contact page, the dock door rolls up. */
export function DockStage() {
  return <FilmStage end={<Opened />}>{(film) => <DockScene {...film} />}</FilmStage>;
}
