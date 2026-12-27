"use client";

import { useGLTF } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useMemo } from "react";
import { FilmCanvas, useFilm, type FilmProps, type ReelProps } from "../film";
import { exposure, Hall } from "./hall";

function Aisle(props: ReelProps) {
  const { quality } = props;
  const gl = useThree((state) => state.gl);
  // Second and third arguments: no Draco, Meshopt decoder bundled with the page.
  const model = useGLTF("/models/aisle.glb", false, true);
  useFilm(useMemo(() => new Hall(gl, model.scene, quality), [gl, model, quality]), props);
  return null;
}

/** The warehouse aisle at the top of the home page. */
export default function HeroScene(props: FilmProps) {
  return (
    <FilmCanvas {...props} exposure={exposure}>
      {(reel) => <Aisle {...reel} />}
    </FilmCanvas>
  );
}
