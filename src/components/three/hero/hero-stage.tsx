"use client";

import dynamic from "next/dynamic";
import { FilmStage } from "../film-stage";

const HeroScene = dynamic(() => import("./hero-scene"), { ssr: false });

/** The aisle at the top of the home page, live. */
export function HeroStage() {
  return <FilmStage>{(film) => <HeroScene {...film} />}</FilmStage>;
}
