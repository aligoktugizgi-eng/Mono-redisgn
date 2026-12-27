"use client";

import dynamic from "next/dynamic";
import type { SystemId } from "@/lib/floor-systems";
import { FilmStage } from "../film-stage";

const CoverScene = dynamic(() => import("./cover-scene"), { ssr: false });

/** A floor system at the top of its own page, live. */
export function CoverStage({ system }: { system: SystemId }) {
  return <FilmStage>{(film) => <CoverScene {...film} system={system} />}</FilmStage>;
}
