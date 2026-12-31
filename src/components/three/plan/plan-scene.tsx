"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import type { FloorPlan, Plot } from "@/lib/floor-plan";
import { gsap, ScrollTrigger, scrollMotionOk, useGSAP } from "@/lib/gsap";
import type { Category, Project } from "@/lib/projects";
import { FilmCanvas, useFilm, type FilmProps, type ReelProps } from "../film";
import { usePictures } from "../settle";
import { framings, isUpright, type Framing } from "./framing";
import { Plan } from "./plan";

export interface PlanSceneProps extends FilmProps {
  plan: FloorPlan;
  framing: Framing;
  kinds: Record<Category, string>;
  areaOf: (project: Project) => string;
  /** The projects that stand out, by their number, and the part of the plan they lie in. Null for all. */
  picked: ReadonlySet<number> | null;
  frame: Plot | null;
  /** Slabs that are lifted a little, by their place in the plan. */
  lifted: readonly number[];
  /** Undefined until the section is in view. "late" if it was before the scene was ready: then nothing is laid anew. */
  entered?: "now" | "late";
  /** Whatever the texts over the picture take from it. */
  words: RefObject<HTMLElement | null>;
  /** Stands above the lifted slabs. */
  note: RefObject<HTMLElement | null>;
  onHover: (slab: number | null) => void;
  onTap: (slab: number) => void;
}

const ripple = "/textures/floor-resin.webp";
const files = {
  low: { stone: "/textures/floor-polished-sm.webp", ripple },
  high: { stone: "/textures/floor-polished.webp", ripple },
};

function Floor({ reel, ...props }: Omit<PlanSceneProps, keyof FilmProps> & { reel: ReelProps }) {
  const { plan, framing, kinds, areaOf, picked, frame, lifted, entered, words, note } = props;
  const { gl, size, invalidate } = useThree();
  const pictures = usePictures(files[reel.quality], true);
  const film = useMemo(() => {
    const rtl = document.documentElement.dir === "rtl";
    return new Plan(gl, pictures, plan, framing, reel.quality, rtl ? -1 : 1);
  }, [gl, pictures, plan, framing, reel.quality]);
  useFilm(film, reel, Object.values(pictures));

  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  useEffect(() => {
    film.onHover = (slab) => latest.current.onHover(slab);
    film.onTap = (slab) => latest.current.onTap(slab);
  }, [film]);

  // Letters are painted once their font has arrived.
  useEffect(() => {
    let current = true;
    const family = getComputedStyle(document.body).fontFamily;
    const sample = Object.values(kinds).join("");
    Promise.allSettled([600, 500].map((weight) => document.fonts.load(`${weight} 20px ${family}`, `${sample}0ışğüöçİ`))).then(() => {
      if (!current) return;
      film.letter(kinds, { family, rtl: document.documentElement.dir === "rtl", area: areaOf });
      invalidate();
    });
    return () => {
      current = false;
    };
  }, [film, kinds, areaOf, invalidate]);

  useEffect(() => {
    if (entered) film.enter(entered === "late");
    invalidate();
  }, [film, entered, invalidate]);
  useEffect(() => {
    film.pick(picked, frame);
    invalidate();
  }, [film, picked, frame, invalidate]);
  useEffect(() => {
    film.hover(lifted);
    invalidate();
  }, [film, lifted, invalidate]);

  // On upright screens the texts stand above the floor. On wide ones they fill the corner that its slant leaves free.
  useEffect(() => {
    const { tall, wide } = framings;
    const text = words.current ? (words.current.offsetTop + words.current.offsetHeight) / size.height : 0.2;
    if (isUpright(size.width, size.height)) film.leave({ ...tall.margins, top: text + 0.03 });
    else film.leave((framing === tall ? wide : framing).margins);
    invalidate();
  }, [film, framing, size, words, invalidate]);

  // The note follows its slab, in front of whatever the camera does.
  useEffect(() => {
    film.onFrame = () => {
      const element = note.current;
      const { lifted } = latest.current;
      if (!element || !lifted.length) return;
      const [x, y] = film.above(lifted);
      const half = element.offsetWidth / 2 + 12;
      const left = Math.min(Math.max(x * size.width, half), size.width - half);
      const top = Math.max(y * size.height, element.offsetHeight + 12);
      element.style.translate = `calc(${left.toFixed(1)}px - 50%) calc(${top.toFixed(1)}px - 100%)`;
    };
  }, [film, note, size]);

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

export default function PlanScene({ quality, flip, onReady, onLost, ...props }: PlanSceneProps) {
  return <FilmCanvas {...{ quality, flip, onReady, onLost }}>{(reel) => <Floor {...props} reel={reel} />}</FilmCanvas>;
}
