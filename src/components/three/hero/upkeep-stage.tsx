"use client";

import dynamic from "next/dynamic";
import type { Service } from "@/lib/routes";
import { Ending } from "../ending";
import { FilmStage } from "../film-stage";

const UpkeepScene = dynamic(() => import("./upkeep-scene"), { ssr: false });

/** At the top of a service page, the work goes down the aisle. */
export function UpkeepStage({ service }: { service: Service }) {
  return <FilmStage end={<Ending picture={`${service}-done`} />}>{(film) => <UpkeepScene {...film} service={service} />}</FilmStage>;
}
