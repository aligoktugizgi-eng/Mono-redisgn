"use client";

import { useGLTF } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useMemo } from "react";
import { RepeatWrapping, SRGBColorSpace, type WebGLRenderer } from "three";
import type { Quality } from "@/lib/three-support";
import { FilmCanvas, useFilm, type Film, type FilmProps, type ReelProps } from "../film";
import { usePictures } from "../settle";
import { exposure, shapeOf, type Stock } from "./hall";

type Shoot = (gl: WebGLRenderer, stock: Stock, quality: Quality) => Film;

const files = {
  low: { ground: "/textures/hall-ground-sm.webp", sheet: "/textures/aisle-sm.webp" },
  high: { ground: "/textures/hall-ground.webp", sheet: "/textures/aisle.webp" },
} satisfies Record<Quality, object>;

/** A film that plays in the warehouse hall. */
export function hallScene(shoot: Shoot) {
  function Aisle(props: ReelProps) {
    const { quality } = props;
    const gl = useThree((state) => state.gl);
    // Second and third arguments: no Draco, Meshopt decoder bundled with the page.
    const model = useGLTF("/models/aisle.glb", false, true);
    const { ground, sheet } = usePictures(files[quality]);
    const film = useMemo(() => {
      ground.wrapS = ground.wrapT = RepeatWrapping;
      ground.colorSpace = SRGBColorSpace;
      ground.anisotropy = 8;
      sheet.anisotropy = quality === "high" ? 8 : 4;
      return shoot(gl, { shape: shapeOf(model.scene), sheet, ground }, quality);
    }, [gl, model, ground, sheet, quality]);
    useFilm(film, props, [ground, sheet]);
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
