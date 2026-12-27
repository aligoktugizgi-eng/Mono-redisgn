"use client";

import dynamic from "next/dynamic";
import { Ending } from "../ending";
import { FilmStage } from "../film-stage";

const DockScene = dynamic(() => import("./dock-scene"), { ssr: false });

/** At the top of the contact page, the dock door rolls up. */
export function DockStage() {
  return <FilmStage end={<Ending picture="dock-open" />}>{(film) => <DockScene {...film} />}</FilmStage>;
}
