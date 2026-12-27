"use client";

import dynamic from "next/dynamic";
import type { SystemId } from "@/lib/floor-systems";
import { FilmStage } from "../film-stage";
import { StorySlides } from "./story-slides";

const StoryScene = dynamic(() => import("./story-scene"), { ssr: false });

/** A floor system on its own page, live: close up at first, then built layer by layer while the page scrolls. */
export function StoryStage({ system }: { system: SystemId }) {
  return <FilmStage still={<StorySlides system={system} />}>{(film) => <StoryScene {...film} system={system} />}</FilmStage>;
}
