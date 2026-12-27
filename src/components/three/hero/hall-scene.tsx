"use client";

import { useGLTF } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useMemo } from "react";
import type { Object3D, WebGLRenderer } from "three";
import type { Quality } from "@/lib/three-support";
import { FilmCanvas, useFilm, type Film, type FilmProps, type ReelProps } from "../film";
import { exposure } from "./hall";

type Shoot = new (gl: WebGLRenderer, model: Object3D, quality: Quality) => Film;

/** A film that plays in the warehouse hall. */
export function hallScene(Shoot: Shoot) {
  function Aisle(props: ReelProps) {
    const { quality } = props;
    const gl = useThree((state) => state.gl);
    // Second and third arguments: no Draco, Meshopt decoder bundled with the page.
    const model = useGLTF("/models/aisle.glb", false, true);
    useFilm(useMemo(() => new Shoot(gl, model.scene, quality), [gl, model, quality]), props);
    return null;
  }
  return function HallScene(props: FilmProps) {
    return (
      <FilmCanvas {...props} exposure={exposure}>
        {(reel) => <Aisle {...reel} />}
      </FilmCanvas>
    );
  };
}
