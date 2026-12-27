"use client";

import { useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CustomToneMapping } from "three";
import type { Quality } from "@/lib/three-support";
import { framings } from "./framing";
import { exposure, Hall } from "./hall";

const settings = {
  /**
   * pixels: real pixels per frame, in millions. Large screens would otherwise pay for detail nobody sees.
   * ratio: real pixels per pixel of the page, at most.
   * rest: how long the dust keeps drifting when nobody moves, in seconds.
   */
  low: { pixels: 0.85, ratio: 1.5, rest: 20 },
  high: { pixels: 2.6, ratio: 1.75, rest: 60 },
} satisfies Record<Quality, object>;

interface SceneProps {
  quality: Quality;
  /** Mirrored by CSS in Arabic, so pointer movement is mirrored too. */
  flip: boolean;
  onReady: () => void;
  /** Called when live 3D should stop and the still picture should return. */
  onLost: () => void;
}

interface AisleProps extends SceneProps {
  onCompiled: () => void;
  /** Real pixels per pixel of the page that suit this screen and device. */
  onRatio: (ratio: number) => void;
  /** 0 to 1 as the camera leaves its opening shot. */
  onAway: (away: number) => void;
}

function Aisle({ quality, flip, onReady, onLost, onCompiled, onRatio, onAway }: AisleProps) {
  const { gl, size, viewport, frameloop, invalidate } = useThree();
  const { pixels, ratio, rest } = settings[quality];
  // Second and third arguments: no Draco, Meshopt decoder bundled with the page.
  const model = useGLTF("/models/aisle.glb", false, true);
  const hall = useMemo(() => new Hall(gl, model.scene, quality), [gl, model, quality]);
  useEffect(() => () => hall.dispose(), [hall]);

  const now = useRef({ frames: 0, slow: 0, still: 0 });
  const [share, setShare] = useState(1);

  useLayoutEffect(() => {
    const fitting = Math.sqrt((pixels * 1e6) / (size.width * size.height));
    onRatio(Math.min(window.devicePixelRatio, ratio, fitting) * share);
  }, [pixels, ratio, size, share, onRatio]);
  // A new size or resolution empties the canvas, so draw again before the browser can show that.
  useLayoutEffect(() => {
    // The same crop as the still picture.
    const framing = window.matchMedia("(orientation: landscape)").matches ? framings.wide : framings.tall;
    hall.resize(framing, size.width, size.height, viewport.dpr);
    if (now.current.frames > 0) hall.draw();
    invalidate();
  }, [hall, size, viewport.dpr, invalidate]);

  const latest = useRef({ onReady, onLost, onCompiled });
  useEffect(() => {
    latest.current = { onReady, onLost, onCompiled };
  });
  useEffect(() => {
    let current = true;
    hall.compile().then(
      () => current && latest.current.onCompiled(),
      () => current && latest.current.onLost(),
    );
    return () => {
      current = false;
    };
  }, [hall]);
  useEffect(() => invalidate(), [frameloop, invalidate]);

  useEffect(() => {
    const wake = () => {
      now.current.still = 0;
      invalidate();
    };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      hall.steer({
        x: (event.clientX / window.innerWidth - 0.5) * (flip ? -1 : 1),
        y: event.clientY / window.innerHeight - 0.5,
      });
      wake();
    };
    const onScroll = () => {
      hall.steer({ scroll: Math.min(window.scrollY / size.height, 1.1) });
      wake();
    };
    onScroll();
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [hall, flip, size.height, invalidate]);

  // Priority 1 takes over drawing, so the picture goes through the lens.
  useFrame((_, delta) => {
    const state = now.current;
    // After a pause the browser reports one long frame. Do not jump.
    const seconds = state.frames === 0 ? 0 : Math.min(delta, 1 / 20);
    state.frames += 1;

    // Slow devices first get fewer pixels, then the still picture.
    // 1/24 s leaves room for phones that cap at 30 frames a second in low power mode.
    if (state.frames > 8 && delta < 0.5) {
      state.slow = Math.max(0, state.slow + (delta > 1 / 24 ? 1 : -0.5));
      if (state.slow > 60) onLost();
      else if (state.slow > 24 && share === 1) {
        state.slow = 0;
        setShare(0.65);
      }
    }

    const travelling = hall.step(seconds);
    state.still = travelling ? 0 : state.still + seconds;
    hall.calm = state.still / rest;
    hall.draw();
    onAway(hall.away);
    if (state.frames === 2) latest.current.onReady();
    if (state.still < rest) invalidate();
  }, 1);

  return null;
}

export default function HeroScene(props: SceneProps) {
  const holder = useRef<HTMLDivElement>(null);
  const [compiled, setCompiled] = useState(false);
  const [ratio, setRatio] = useState(1);
  const [onScreen, setOnScreen] = useState(true);

  // No drawing at all once the hero has scrolled away.
  useEffect(() => {
    const element = holder.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry?.isIntersecting ?? true));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The text and the shade behind it leave with the opening shot.
  const away = useCallback((value: number) => {
    holder.current?.closest("section")?.style.setProperty("--away", value.toFixed(3));
  }, []);
  useEffect(() => () => away(0), [away]);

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
          gl.domElement.addEventListener("webglcontextlost", props.onLost, { once: true });
        }}
      >
        <Aisle {...props} onCompiled={useCallback(() => setCompiled(true), [])} onRatio={setRatio} onAway={away} />
      </Canvas>
    </div>
  );
}
