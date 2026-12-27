"use client";

import { useGLTF, useTexture } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Color, CustomToneMapping, MathUtils, Raycaster, Vector2, Vector3, type PerspectiveCamera } from "three";
import type { SystemId } from "@/lib/floor-systems";
import { gsap, ScrollTrigger, scrollMotionOk, useGSAP } from "@/lib/gsap";
import type { Quality } from "@/lib/three-support";
import { Lens } from "../lens";
import { Director } from "./director";
import { Dust } from "./dust";
import type { Surfaces } from "./materials";
import { buildFloor, HALF, surfaceFiles } from "./model";
import { connectHands } from "./rig";
import { systems } from "./systems";

const settings = {
  low: { dpr: 1.5, size: "-sm", anisotropy: 4, taps: 30, reach: 4, dust: 70 },
  high: { dpr: 2, size: "", anisotropy: 8, taps: 40, reach: 5, dust: 150 },
} satisfies Record<Quality, object>;

/** How close to the side of the panel the line to the list may start, in pixels. */
const EDGE = 56;

/** Same as --color-jet-soft. The corners of the picture fall off into it. */
const PANEL = "#0a0a0a";

export interface Point {
  x: number;
  y: number;
}

export interface FloorSceneProps {
  quality: Quality;
  surface: RefObject<HTMLDivElement | null>;
  system: SystemId;
  /** Picked layer, counted from the surface down. */
  row: number;
  /** Counts the picks, so the same layer can be picked again. */
  picks: number;
  exploded: boolean;
  /** True once the section is well in view: the entrance may play. */
  entered: boolean;
  /** For visitors who prefer reduced motion: still interactive, but nothing travels. */
  calm: boolean;
  onSelect: (row: number) => void;
  onGrab: () => void;
  /** Left and right ends of the picked layer on screen, for the line to the list, and whether it is picked out yet. */
  onOutline: (left: Point, right: Point, seconds: number, shown: boolean) => void;
  onReady: () => void;
  onLost: () => void;
}

function useFloor(quality: Quality) {
  const { size, anisotropy } = settings[quality];
  // Second and third arguments: no Draco, Meshopt decoder bundled with the page.
  const model = useGLTF("/models/floor.glb", false, true);
  const surfaces: Surfaces = useTexture(useMemo(() => surfaceFiles(size), [size]));
  const floor = useMemo(
    () => buildFloor(model.scene, surfaces, anisotropy),
    [model, surfaces, anisotropy],
  );
  useEffect(() => () => floor.dispose(), [floor]);
  return floor;
}

interface StageProps extends FloorSceneProps {
  /** Fewer pixels, after a slow start. */
  reduced: boolean;
  onCompiled: () => void;
  /** Frames take too long: draw fewer pixels. */
  onSlow: () => void;
}

function Stage(props: StageProps) {
  const { quality, surface, system, row, picks, exploded, entered, calm, reduced } = props;
  const { gl, scene, size, viewport, frameloop, invalidate } = useThree();
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const floor = useFloor(quality);
  const director = useMemo(() => new Director(floor, invalidate, calm), [floor, invalidate, calm]);
  useEffect(() => () => director.dispose(), [director]);
  const lens = useMemo(() => new Lens(gl, { ...settings[quality], page: new Color(PANEL) }), [gl, quality]);
  useEffect(() => () => lens.dispose(), [lens]);
  const dust = useMemo(() => new Dust(floor.shared, settings[quality].dust), [floor, quality]);
  useEffect(() => () => dust.dispose(), [dust]);

  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => director.show(system, row, picks), [director, system, row, picks]);
  useEffect(() => director.part(exploded), [director, exploded]);
  useEffect(() => {
    // Already on screen: take over from the still picture exactly as it is. Otherwise wait in the dark.
    const box = surface.current?.getBoundingClientRect();
    if (box && (box.top > window.innerHeight * 0.75 || box.bottom < 0)) director.hide();
  }, [director, surface]);
  useEffect(() => {
    if (entered) director.enter();
  }, [director, entered]);
  useEffect(() => invalidate(), [frameloop, invalidate]);

  const now = useRef({ time: 0, frames: 0, slow: 0, flowing: false, air: 0, left: { x: 0, y: 0 }, right: { x: 0, y: 0 } });
  const draw = useCallback(() => {
    const { time, air } = now.current;
    lens.render(scene, camera, director.optics, time);
    dust.render(gl, camera, director.optics, lens.shot.depthTexture, lens.side, time, air);
  }, [gl, lens, dust, director, scene, camera]);
  // A new size or resolution empties the canvas, so draw again before the browser can show that.
  useLayoutEffect(() => {
    // Screens with large pixels get extra ones inside the lens, for smooth edges.
    const extra = quality === "high" && viewport.dpr < 1.5 && !reduced ? 1.5 : 1;
    lens.setSize(Math.round(size.width * viewport.dpr * extra), Math.round(size.height * viewport.dpr * extra));
    if (now.current.frames < 4) return;
    director.frame(camera, size.width / size.height);
    draw();
    invalidate();
  }, [director, lens, draw, quality, reduced, camera, size, viewport.dpr, invalidate]);

  useEffect(() => {
    let current = true;
    Promise.all([lens.compile(scene, camera), dust.compile(gl, camera)]).then(
      () => current && latest.current.onCompiled(),
      () => current && latest.current.onLost(),
    );
    return () => {
      current = false;
    };
  }, [gl, lens, dust, scene, camera, director]);

  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const caster = new Raycaster();
    const at = (x: number, y: number) => {
      caster.setFromCamera(new Vector2(x, y), camera);
      return director.hit(caster.ray);
    };
    const hover = (part: ReturnType<typeof at>) => {
      director.hover(part);
      element.style.cursor = part ? "pointer" : "";
    };
    return connectHands(element, director.rig, {
      onGrab: () => {
        hover(null);
        director.grab();
        latest.current.onGrab();
      },
      onMove: invalidate,
      onTap: (x, y) => {
        const part = at(x, y);
        const picked = part ? systems[latest.current.system].rows.indexOf(part) : -1;
        if (picked >= 0) latest.current.onSelect(picked);
      },
      onHover: (x, y) => {
        hover(at(x, y));
        if (calm) return;
        director.rig.look(x, y);
        invalidate();
      },
      onLeave: () => {
        hover(null);
        director.rig.look(0, 0);
        invalidate();
      },
    });
  }, [director, surface, camera, calm, invalidate]);

  // The camera tips slightly as the section travels up the screen.
  useGSAP(
    () => {
      if (calm) return;
      gsap.matchMedia().add(scrollMotionOk, () => {
        ScrollTrigger.create({
          trigger: surface.current,
          start: "top bottom",
          end: "bottom top",
          onUpdate: ({ progress }) => {
            director.rig.lean = progress * 2 - 1;
            invalidate();
          },
        });
      });
    },
    { dependencies: [director, calm] },
  );

  const corner = useMemo(() => new Vector3(), []);

  // Priority 1 takes over drawing, so the picture goes through the lens.
  useFrame((_, delta) => {
    const state = now.current;
    const seconds = Math.min(delta, 1 / 20);
    state.frames += 1;
    state.time += seconds;

    // Slow devices first get fewer pixels, then the still picture.
    if (state.flowing && state.frames > 8 && delta < 0.5) {
      state.slow = Math.max(0, state.slow + (delta > 1 / 22 ? 1 : -0.5));
      if (state.slow > 60) {
        state.slow = 0;
        props.onLost();
      } else if (state.slow > 24 && !reduced) {
        state.slow = 0;
        props.onSlow();
      }
    }

    const { rig } = director;
    if (calm) rig.settle();
    const travelling = rig.step(seconds) && !calm;
    const focusing = director.frame(camera, size.width / size.height, calm ? Infinity : seconds);
    // Dust shows only while the camera travels, so the last picture does not freeze it in the air.
    const windy = travelling && entered && !reduced;
    state.air = MathUtils.damp(state.air, windy ? 1 : 0, windy ? 0.7 : 1.4, seconds);
    if (state.air < 0.01 && !windy) state.air = 0;
    draw();

    // Ends of the picked layer. Weighted, so the point slides round a corner instead of jumping.
    const part = floor.parts[systems[system].rows[row] ?? "coating"];
    const width = part.group.scale.x;
    const reach = HALF.x + HALF.z - part.cut;
    const points = (
      [
        [-HALF.x, -HALF.z],
        [HALF.x, -HALF.z],
        [HALF.x, reach - HALF.x],
        [reach - HALF.z, HALF.z],
        [-HALF.x, HALF.z],
      ] as const
    ).map(([x, z]) => {
      corner.set(x * width, part.group.position.y + part.setup.tall, z * width).project(camera);
      return { x: ((corner.x + 1) / 2) * size.width, y: ((1 - corner.y) / 2) * size.height };
    });
    let sliding = false;
    for (const [side, sign, border] of [["left", -1, EDGE], ["right", 1, size.width - EDGE]] as const) {
      const far = Math.max(...points.map((point) => point.x * sign));
      const sum = { x: 0, y: 0, weight: 0 };
      for (const point of points) {
        const weight = Math.exp((point.x * sign - far) / 9);
        sum.x += point.x * weight;
        sum.y += point.y * weight;
        sum.weight += weight;
      }
      const goal = { x: sum.x / sum.weight, y: sum.y / sum.weight };
      // In a close-up the layer runs out of the picture. The line then starts where its front edge does.
      if (goal.x * sign > border * sign) {
        goal.x = border;
        goal.y = Math.max(
          ...points.map((a, i) => {
            const b = points[(i + 1) % points.length]!;
            return (a.x - border) * (b.x - border) < 0 ? a.y + ((border - a.x) / (b.x - a.x)) * (b.y - a.y) : -Infinity;
          }),
        );
      }
      const end = state[side];
      const rate = calm || state.frames < 4 ? 1e3 : 14;
      end.x = MathUtils.damp(end.x, goal.x, rate, seconds);
      end.y = MathUtils.damp(end.y, goal.y, rate, seconds);
      sliding ||= Math.abs(end.x - goal.x) + Math.abs(end.y - goal.y) > 0.2;
    }
    props.onOutline(state.left, state.right, seconds, director.shows);

    state.flowing = travelling || sliding || focusing || state.air > 0;
    if (state.frames === 3) props.onReady();
    if (state.flowing || state.frames < 4) invalidate();
  }, 1);

  return <primitive object={floor.root} />;
}

export default function FloorScene(props: FloorSceneProps) {
  const { surface, quality, onReady, onLost } = props;
  const { dpr } = settings[quality];
  const [phase, setPhase] = useState<"compiling" | "warming" | "ready">("compiling");
  const [onScreen, setOnScreen] = useState(true);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry?.isIntersecting ?? true), {
      rootMargin: "200px",
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [surface]);

  const compiled = useCallback(() => setPhase((now) => (now === "compiling" ? "warming" : now)), []);
  const slow = useCallback(() => setReduced(true), []);
  const ready = useCallback(() => {
    setPhase("ready");
    onReady();
  }, [onReady]);
  // Nothing is drawn before the shaders are compiled, or while the model is off screen.
  const drawing = phase === "warming" || (phase === "ready" && onScreen);

  return (
    <Canvas
      frameloop={drawing ? "demand" : "never"}
      dpr={reduced ? Math.min(window.devicePixelRatio, dpr) * 0.65 : [1, dpr]}
      resize={{ scroll: false }}
      // Pointer input is handled on the surrounding element, so page scrolling keeps working.
      style={{ pointerEvents: "none" }}
      camera={{ fov: 26, near: 0.5, far: 40 }}
      // The lens smooths edges itself, before it blurs and grades.
      gl={{ antialias: false, alpha: false, stencil: false, powerPreference: "high-performance" }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = CustomToneMapping;
        scene.background = new Color(0, 0, 0);
        gl.domElement.addEventListener("webglcontextlost", onLost, { once: true });
      }}
    >
      <Stage {...props} reduced={reduced} onReady={ready} onCompiled={compiled} onSlow={slow} />
    </Canvas>
  );
}
