"use client";

import type { Service } from "@/lib/routes";
import type { FilmProps } from "../film";
import { hallScene } from "./hall-scene";
import { Upkeep } from "./upkeep";

const scenes = {
  levelling: hallScene((...set) => new Upkeep(...set, "levelling")),
  testing: hallScene((...set) => new Upkeep(...set, "testing")),
  maintenance: hallScene((...set) => new Upkeep(...set, "maintenance")),
} satisfies Record<Service, unknown>;

/** The hall's floor at the top of a service page, while the work is done on it. */
export default function UpkeepScene({ service, ...film }: FilmProps & { service: Service }) {
  const Scene = scenes[service];
  return <Scene {...film} />;
}
