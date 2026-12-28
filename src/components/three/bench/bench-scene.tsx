"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import type { SystemId } from "@/lib/floor-systems";
import { gsap, ScrollTrigger, scrollMotionOk, useGSAP } from "@/lib/gsap";
import type { Quality } from "@/lib/three-support";
import { FilmCanvas, useFilm, type FilmProps, type ReelProps } from "../film";
import { usePictures } from "../settle";
import { Bench } from "./bench";
import type { Thing } from "./world";

/** For the buttons beside the scene. */
export interface BenchHandle {
  lift: (thing: Thing) => void;
  finish: (system: SystemId) => void;
}

interface BenchSceneProps extends FilmProps {
  /** The floor it opens with. */
  system: SystemId;
  /** Undefined until the section is in view. "late" if it was before the scene was ready: then everything lies there already. */
  entered?: "now" | "late";
  handle: RefObject<BenchHandle | null>;
  /** A visitor has picked something up. */
  onTouch: () => void;
}

const files = (size: string) => ({
  skin: `/textures/floor-top${size}.webp`,
  open: `/textures/floor-polished${size}.webp`,
  resin: "/textures/floor-resin.webp",
});
const pictures: Record<Quality, ReturnType<typeof files>> = { low: files("-sm"), high: files("") };
const rooms: Record<Quality, { hall: string }> = { low: { hall: "/textures/hall-sm.webp" }, high: { hall: "/textures/hall.webp" } };

function Stage({ reel, system, entered, handle, onTouch }: Omit<BenchSceneProps, keyof FilmProps> & { reel: ReelProps }) {
  const { gl, invalidate } = useThree();
  const surfaces = usePictures(pictures[reel.quality], true);
  const room = usePictures(rooms[reel.quality]);
  const loaded = useMemo(() => ({ ...surfaces, ...room }), [surfaces, room]);
  const first = useRef(system);
  const film = useMemo(() => new Bench(gl, loaded, reel.quality, first.current), [gl, loaded, reel.quality]);
  useFilm(film, reel, Object.values(loaded));

  useEffect(() => {
    film.onTouch = onTouch;
  }, [film, onTouch]);
  useEffect(() => {
    if (entered) film.enter(entered === "late");
    invalidate();
  }, [film, entered, invalidate]);
  useEffect(() => {
    handle.current = {
      lift: (thing) => {
        film.lift(thing);
        invalidate();
      },
      finish: (next) => {
        film.finish(next);
        invalidate();
      },
    };
    return () => {
      handle.current = null;
    };
  }, [film, handle, invalidate]);

  // The camera tips slightly as the section travels up the screen.
  useGSAP(
    () => {
      gsap.matchMedia().add(scrollMotionOk, () => {
        ScrollTrigger.create({
          trigger: gl.domElement,
          start: "top bottom",
          end: "bottom top",
          onUpdate: ({ progress }) => {
            film.rig.lean = progress * 2 - 1;
            invalidate();
          },
        });
      });
    },
    { dependencies: [film] },
  );
  return null;
}

export default function BenchScene({ quality, flip, onReady, onLost, ...props }: BenchSceneProps) {
  return <FilmCanvas {...{ quality, flip, onReady, onLost }}>{(reel) => <Stage {...props} reel={reel} />}</FilmCanvas>;
}
