"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CustomToneMapping, type Texture } from "three";
import type { Quality } from "@/lib/three-support";
import { follow } from "./follow";
import { beat, Clock } from "./clock";
import { Pace, reach, Rehearsal, type Budget } from "./pace";
import { shows, watch } from "./safety";
import { settle } from "./settle";

/** A live scene behind the opening text of a page. It starts on the still picture and takes over from it. */
export interface Film {
  /** Crops like the still picture does in CSS. Size on the page, and how many real pixels each of its pixels gets. */
  resize: (upright: boolean, width: number, height: number, ratio: number) => void;
  compile: () => Promise<unknown>;
  /** Where the visitor points, -0.5 to 0.5 across the window, and how far the page has scrolled, in scenes. */
  steer: (to: { x?: number; y?: number; scroll?: number }) => void;
  /** Moves on by a frame. True while the camera is still travelling. */
  step: (seconds: number) => boolean;
  draw: () => void;
  /** Goes on with a picture that stands still, see `Lens.refine`. True for as long as it gets any finer. */
  refine?: () => boolean;
  /** 0 to 1 while nobody moves. Whatever drifts settles towards the end, so the last picture does not freeze. */
  calm: number;
  /** How far the camera has come from its opening shot, in scenes. The text of the page keeps step with it. */
  readonly away: number;
  /** Where the page itself has been scrolled to, in scenes. The camera glides after it, but words must not: a thumb is quick. */
  readonly told?: number;
  /**
   * Lets visitors turn the model on a surface of the page, by mouse, touch and keyboard. Returns how to stop.
   * `wake` asks for frames.
   */
  hands?: (surface: HTMLElement, flip: boolean, wake: () => void) => () => void;
  /** Comes to rest on a scene, quickly and for good: the next page opens with that picture. */
  rest?: (scene: number) => void;
  /** Seconds it goes on drawing after the last movement. Left out, it is as long as air keeps drifting. */
  readonly lull?: number;
  /** What a pixel costs, compared with the hall on the home page. */
  readonly weight: number;
  dispose: () => void;
}

export interface FilmProps {
  quality: Quality;
  /** Mirrored by CSS in Arabic, so pointer movement is mirrored too. */
  flip: boolean;
  onReady: () => void;
  /** Called when live 3D should stop and the still picture should return. */
  onLost: () => void;
}

/** What `FilmCanvas` hands to the scene inside it. */
export interface ReelProps extends FilmProps {
  onCompiled: () => void;
  /** Real pixels per pixel of the page that suit this screen and device. */
  onRatio: (ratio: number) => void;
  onAway: (away: number, told?: number) => void;
}

const settings = {
  /** rest: how long the air keeps drifting when nobody moves, in seconds. */
  low: { pixels: [0.85, 1.4, 1.4], ratio: [1.5, 2, 2], rest: 20 },
  high: { pixels: [2.6, 5.2, 8.4], ratio: [1.75, 2, 3], rest: 60 },
} as const satisfies Record<Quality, Budget & { rest: number }>;

/** Runs a film: size, mouse, scrolling and frames. `pictures` are those its surfaces need. */
export function useFilm(film: Film, { quality, flip, onReady, onLost, onCompiled, onRatio, onAway }: ReelProps, pictures: Iterable<Texture> = []) {
  const { gl, size, viewport, frameloop, invalidate } = useThree();
  const rest = film.lull ?? settings[quality].rest;
  const [clock] = useState(() => new Clock(gl));
  useEffect(() => () => film.dispose(), [film]);

  const now = useRef({ frames: 0, still: 0, hidden: true });
  const { start, most, full } = reach((size.width * size.height * film.weight) / 1e6, settings[quality], clock.tells);
  const [pace] = useState(() => new Pace(most / start, undefined, full));
  const [rehearsal] = useState(() => new Rehearsal(pace, clock));
  const [share, setShare] = useState(1);
  useLayoutEffect(() => onRatio(Math.min(most, start * share)), [start, most, share, onRatio]);
  // A new size or resolution empties the canvas, so draw again before the browser can show that.
  useLayoutEffect(() => {
    film.resize(!window.matchMedia("(orientation: landscape)").matches, size.width, size.height, viewport.dpr);
    if (now.current.frames > 0) film.draw();
    invalidate();
  }, [film, size, viewport.dpr, invalidate]);

  const latest = useRef({ onReady, onLost, onCompiled, pictures });
  useEffect(() => {
    latest.current = { onReady, onLost, onCompiled, pictures };
  });
  useEffect(() => {
    let current = true;
    settle(gl, latest.current.pictures, () => film.compile(), () => current).then(
      () => current && latest.current.onCompiled(),
      () => current && latest.current.onLost(),
    );
    return () => {
      current = false;
    };
  }, [gl, film]);
  useEffect(() => invalidate(), [frameloop, invalidate]);

  useEffect(() => {
    const wake = () => {
      now.current.still = 0;
      invalidate();
    };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      film.steer({
        x: (event.clientX / window.innerWidth - 0.5) * (flip ? -1 : 1),
        y: event.clientY / window.innerHeight - 0.5,
      });
      wake();
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    const canvas = gl.domElement;
    const stop = follow(canvas, (scroll) => {
      film.steer({ scroll });
      wake();
    });
    const section = canvas.closest("section");
    const surface = section?.querySelector<HTMLElement>("[data-film-surface]");
    const letGo = surface && film.hands?.(surface, flip, wake);
    // Asked for by page-turn.ts before a match cut, on the link in the scene.
    const onRest = ({ target }: Event) => {
      const scene = (target as Element).closest("[data-scene]");
      if (scene) film.rest?.([...section!.querySelectorAll("[data-scene]")].indexOf(scene) + 1);
      wake();
    };
    section?.addEventListener("film-rest", onRest);
    return () => {
      window.removeEventListener("pointermove", onPointer);
      section?.removeEventListener("film-rest", onRest);
      stop();
      letGo?.();
    };
  }, [gl, film, flip, invalidate]);

  // Priority 1 takes over drawing, so the picture goes through the lens.
  useFrame((_, delta) => {
    const state = now.current;
    // After a pause the browser reports one long frame. Do not jump.
    const seconds = state.frames === 0 ? 0 : Math.min(delta, 1 / 20);
    state.frames += 1;

    if (!state.hidden && state.frames > 8) {
      const change = pace.note(delta, clock.read(), beat());
      if (change === "changed") setShare(pace.share);
      if (change === "lost") onLost();
    }

    const travelling = film.step(seconds);
    state.still = travelling ? 0 : state.still + seconds;
    film.calm = state.still / rest;
    let more = state.still < rest;
    if (!more && film.refine && state.frames > 2) more = film.refine();
    else clock.measure(() => film.draw());
    onAway(film.away, film.told);
    if (state.hidden && state.frames > 1) {
      const next = rehearsal.step();
      if (next === "changed") setShare(pace.share);
      if (next === "over") {
        state.hidden = false;
        void shows(gl).then((well) => latest.current[well ? "onReady" : "onLost"]());
      }
    }
    if (more || state.hidden) invalidate();
  }, 1);
}

interface FilmCanvasProps extends FilmProps {
  exposure?: number;
  children: (reel: ReelProps) => ReactNode;
}

export function FilmCanvas({ exposure = 1, children, ...props }: FilmCanvasProps) {
  const holder = useRef<HTMLDivElement>(null);
  const [compiled, setCompiled] = useState(false);
  const [ratio, setRatio] = useState(1);
  const [onScreen, setOnScreen] = useState(true);

  // No drawing at all once the picture has scrolled away.
  useEffect(() => {
    const element = holder.current;
    if (!element) return;
    const observer = new IntersectionObserver((entries) => setOnScreen(entries.at(-1)?.isIntersecting ?? true));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const onCompiled = useCallback(() => setCompiled(true), []);
  const said = useRef<Record<string, string>>({ "--away": "0.000" });
  const onAway = useCallback((away: number, told?: number) => {
    for (const [name, value] of [["--away", away], ["--told", told]] as const) {
      const next = value?.toFixed(3);
      if (next === undefined || next === said.current[name]) continue;
      said.current[name] = next;
      holder.current?.closest("section")?.style.setProperty(name, next);
    }
  }, []);
  // Without the live scene, nothing fades.
  useEffect(() => {
    const section = holder.current?.closest("section");
    return () => ["--away", "--told"].forEach((name) => section?.style.removeProperty(name));
  }, []);

  return (
    <div ref={holder} className="size-full">
      <Canvas
        frameloop={compiled && onScreen ? "demand" : "never"}
        dpr={ratio}
        resize={{ scroll: false }}
        // The lens smooths edges itself, before it blurs and grades.
        gl={{ antialias: false, alpha: false, stencil: false, depth: false, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.toneMapping = CustomToneMapping;
          gl.toneMappingExposure = exposure;
          watch(gl, props.onLost);
        }}
      >
        {children({ ...props, onCompiled, onRatio: setRatio, onAway })}
      </Canvas>
    </div>
  );
}
