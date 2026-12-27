"use client";

import dynamic from "next/dynamic";
import { FilmStage } from "../film-stage";
import type { StoryName } from "./story-scene";
import { StorySlides } from "./story-slides";

const StoryScene = dynamic(() => import("./story-scene"), { ssr: false });

/** A film of the floor behind the text of a page, played by scrolling. */
export function StoryStage({ name }: { name: StoryName }) {
  return <FilmStage still={<StorySlides name={name} />}>{(film) => <StoryScene {...film} name={name} />}</FilmStage>;
}
