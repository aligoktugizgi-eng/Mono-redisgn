"use client";

import { useThree } from "@react-three/fiber";
import { useMemo } from "react";
import type { SystemId } from "@/lib/floor-systems";
import { FilmCanvas, useFilm, type FilmProps, type ReelProps } from "../film";
import { building, range } from "./plots";
import { Story } from "./story";
import { useFloor } from "./use-floor";

/** A system's own film, or the one that leads through all of them. */
export type StoryName = SystemId | "range";

function Slab({ name, ...props }: ReelProps & { name: StoryName }) {
  const { quality } = props;
  const gl = useThree((state) => state.gl);
  const { floor, pictures } = useFloor(quality);
  useFilm(useMemo(() => new Story(gl, floor, name === "range" ? range : building(name), quality), [gl, floor, name, quality]), props, pictures);
  return null;
}

export default function StoryScene({ name, ...props }: FilmProps & { name: StoryName }) {
  return <FilmCanvas {...props}>{(reel) => <Slab {...reel} name={name} />}</FilmCanvas>;
}
