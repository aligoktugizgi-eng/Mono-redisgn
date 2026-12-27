"use client";

import { useThree } from "@react-three/fiber";
import { useMemo } from "react";
import type { SystemId } from "@/lib/floor-systems";
import { FilmCanvas, useFilm, type FilmProps, type ReelProps } from "../film";
import { Cover } from "./cover";
import { useFloor } from "./use-floor";

function Slab({ system, ...props }: ReelProps & { system: SystemId }) {
  const { quality } = props;
  const gl = useThree((state) => state.gl);
  const floor = useFloor(quality);
  useFilm(useMemo(() => new Cover(gl, floor, system, quality), [gl, floor, system, quality]), props);
  return null;
}

/** One floor system close up, at the top of its own page. */
export default function CoverScene({ system, ...props }: FilmProps & { system: SystemId }) {
  return <FilmCanvas {...props}>{(reel) => <Slab {...reel} system={system} />}</FilmCanvas>;
}
