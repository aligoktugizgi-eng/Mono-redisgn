"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Color, CustomToneMapping, MathUtils, Raycaster, Vector2, Vector3, type PerspectiveCamera } from "three";
import type { SystemId } from "@/lib/floor-systems";
import { gsap, ScrollTrigger, scrollMotionOk, useGSAP } from "@/lib/gsap";
import type { Quality } from "@/lib/three-support";
import { beat, Clock } from "../clock";
import { Lens } from "../lens";
import { Pace, Rehearsal } from "../pace";
import { shows, watch } from "../safety";
import { settle } from "../settle";
import { Director } from "./director";
import { Dust } from "./dust";
import { HALF } from "./model";
import { connectHands, LENS } from "./rig";
import { connectSlider, type Slider } from "./slider";
import { systems } from "./systems";
import { useFloor } from "./use-floor";

const settings = {
  /** dpr: real pixels per pixel of the page, to start with and at most. */
  low: { dpr: [1.5, 2.25], taps: 30, reach: 4, dust: 70 },
  high: { dpr: [2, 2], taps: 40, reach: 5, dust: 150 },
} as const satisfies Record<Quality, object>;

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
  /** Pulls the layers apart. */
  slider: RefObject<HTMLDivElement | null>;
  system: SystemId;
  /** Picked layer, counted from the surface down. */
  row: number;
  /** Counts the picks, so the same layer can be picked again. */
  picks: number;
  /** Layer under the mouse, on the model or in the list. -1 for none. */
  hovered: number;
  /** Counts the wishes to return to the first view. */
  resets: number;
  /** Counts up for every wish to come closer, and down for every wish to see more. */
  zooms: number;
  exploded: boolean;
  /** True once the section is well in view: the entrance may play. */
  entered: boolean;
  /** For visitors who prefer reduced motion: still interactive, but nothing travels. */
  calm: boolean;
  onSelect: (row: number) => void;
  onHover: (row: number) => void;
  onGrab: () => void;
  /** A hand has lifted a layer. */
  onLift: (row: number) => void;
  /** A hand has moved the slider. Tells whether the layers now count as separated. */
  onPull: (apart: boolean) => void;
  /** -1 when the camera cannot come closer, 1 when it cannot go further away, 0 in between. */
  onLimit: (limit: number) => void;
  /** Left and right ends of the picked layer on screen, for the line to the list, and whether it is picked out yet. */
  onOutline: (left: Point, right: Point, seconds: number, shown: boolean) => void;
  onReady: () => void;
  onLost: () => void;
}

interface StageProps extends FloorSceneProps {
  pace: Pace;
  /** How far `pace` may go with a card that says how long it works. */
  finest: number;
  /** Pixels inside the lens for each pixel on the screen. */
  extra: number;
  onCompiled: () => void;
  onPace: () => void;
}

function Stage(props: StageProps) {
  const { quality, surface, slider, system, row, picks, hovered, resets, zooms, exploded, entered, calm, pace, finest, extra } = props;
  const { gl, scene, size, viewport, frameloop, invalidate } = useThree();
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const { floor, pictures } = useFloor(quality);
  const [clock] = useState(() => new Clock(gl));
  useEffect(() => {
    if (clock.tells) pace.raise(finest);
  }, [clock, pace, finest]);
  const [rehearsal] = useState(() => new Rehearsal(pace, clock));
  const now = useRef({ time: 0, frames: 0, hidden: true, flowing: false, stirred: true, air: 0, limit: 0, left: { x: 0, y: 0 }, right: { x: 0, y: 0 } });
  /** Something has changed, so the next picture is a new one. Without this, a frame goes on with the last. */
  const stir = useCallback(() => {
    now.current.stirred = true;
    invalidate();
  }, [invalidate]);
  const director = useMemo(() => new Director(floor, stir, calm), [floor, stir, calm]);
  useEffect(() => () => director.dispose(), [director]);
  const lens = useMemo(() => new Lens(gl, { ...settings[quality], page: new Color(PANEL), smears: !calm, rests: true }), [gl, quality, calm]);
  useEffect(() => () => lens.dispose(), [lens]);
  const dust = useMemo(() => new Dust(floor.shared, settings[quality].dust), [floor, quality]);
  useEffect(() => () => dust.dispose(), [dust]);

  const latest = useRef({ ...props, pictures });
  useEffect(() => {
    latest.current = { ...props, pictures };
  });

  useEffect(() => director.show(system, row, picks), [director, system, row, picks]);
  useEffect(() => director.part(exploded), [director, exploded]);
  useEffect(() => director.hover(systems[system].rows[hovered] ?? null), [director, system, hovered]);
  useEffect(() => director.reset(), [director, resets]);
  const pressed = useRef(zooms);
  useEffect(() => {
    if (zooms !== pressed.current) director.press(zooms - pressed.current);
    pressed.current = zooms;
  }, [director, zooms]);
  useEffect(() => {
    if (entered) director.enter();
  }, [director, entered]);
  useEffect(() => invalidate(), [frameloop, invalidate]);

  const ahead = useCallback(() => floor.ahead(gl, scene, camera, lens.shot.width, lens.shot.height), [gl, floor, lens, scene, camera]);
  const draw = useCallback(() => {
    const { time, air } = now.current;
    ahead();
    lens.render(scene, camera, director.optics, time);
    dust.render(gl, camera, director.optics, lens.shot.depthTexture, lens.side, time, air);
  }, [gl, ahead, lens, dust, director, scene, camera]);
  /** Goes on with the last picture while nothing moves. True for as long as it gets any finer. */
  const refine = useCallback(() => {
    const more = lens.refine(scene, camera, director.optics, now.current.time, (taken) => {
      floor.exposure(taken + 1);
      ahead();
    });
    floor.exposure(0);
    return more;
  }, [floor, ahead, lens, director, scene, camera]);
  // A new size or resolution empties the canvas, so draw again before the browser can show that.
  useLayoutEffect(() => {
    lens.setSize(Math.round(size.width * viewport.dpr * extra), Math.round(size.height * viewport.dpr * extra));
    if (now.current.hidden) return;
    director.frame(camera, size.width / size.height);
    draw();
    stir();
  }, [director, lens, draw, extra, camera, size, viewport.dpr, stir]);

  useEffect(() => {
    let current = true;
    settle(gl, latest.current.pictures, () => Promise.all([lens.compile(scene, camera), dust.compile(gl, camera)]), () => current).then(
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
      latest.current.onHover(part ? systems[latest.current.system].rows.indexOf(part) : -1);
      element.style.cursor = part ? "pointer" : "";
    };
    return connectHands(element, director.rig, {
      onGrab: (zooming) => {
        hover(null);
        director.grab(zooming);
        latest.current.onGrab();
      },
      onMove: stir,
      onRelease: () => director.letGo(),
      onZoom: (factor, x, y) => director.zoom(factor, { x, y, camera }),
      onPress: (way) => {
        director.press(way);
        latest.current.onGrab();
      },
      onHold: (x, y) => {
        const part = director.take(x, y, camera);
        if (!part) return false;
        hover(null);
        element.style.cursor = "grabbing";
        latest.current.onLift(systems[latest.current.system].rows.indexOf(part));
        return true;
      },
      onCarry: (x, y) => {
        director.carry(x, y);
        if (!calm) director.hand.point(x, y);
      },
      onDrop: () => {
        element.style.cursor = "";
        director.drop();
      },
      onTap: (x, y) => {
        const part = at(x, y);
        const picked = part ? systems[latest.current.system].rows.indexOf(part) : -1;
        if (picked >= 0) latest.current.onSelect(picked);
      },
      onHover: (x, y) => {
        hover(at(x, y));
        if (calm) return;
        director.rig.look(x, y);
        director.hand.point(x, y);
        stir();
      },
      onDrag: (x, y) => {
        if (!calm) director.hand.point(x, y);
      },
      onLeave: () => {
        hover(null);
        director.rig.look(0, 0);
        director.hand.leave();
        stir();
      },
    });
  }, [director, surface, camera, calm, stir]);

  const gap = useRef<Slider | null>(null);
  useEffect(() => {
    if (!slider.current) return;
    const connected = (gap.current = connectSlider(slider.current, {
      onPull: (open) => {
        director.pull(open);
        latest.current.onPull(director.apart);
      },
      onRelease: () => director.letGo(),
    }));
    return () => connected.disconnect();
  }, [director, slider]);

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
            stir();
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

    if (!state.hidden && state.flowing && state.frames > 8) {
      const change = pace.note(delta, clock.read(), beat());
      if (change === "changed") props.onPace();
      if (change === "lost") props.onLost();
    }

    const { rig } = director;
    if (calm) rig.settle();
    const travelling = rig.step(seconds) && !calm;
    const focusing = director.frame(camera, size.width / size.height, calm ? Infinity : seconds);
    gap.current?.show(director.shown);
    // Dust shows only while the camera travels, so the last picture does not freeze it in the air.
    const windy = travelling && !rig.slows && entered && pace.share > 0.75;
    state.air = MathUtils.damp(state.air, windy ? 1 : 0, windy ? 0.7 : 1.4, seconds);
    if (state.air < 0.01 && !windy) state.air = 0;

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
    if (rig.limit !== state.limit) props.onLimit((state.limit = rig.limit));

    state.flowing = travelling || sliding || focusing || state.air > 0;
    const live = state.flowing || state.stirred || state.hidden;
    state.stirred = false;
    let more = live;
    if (live) clock.measure(draw);
    else more = refine();
    const next = state.hidden && state.frames > 2 ? rehearsal.step() : "again";
    if (next === "changed") props.onPace();
    if (next === "over") {
      state.hidden = false;
      void shows(gl).then((well) => {
        if (!well) return props.onLost();
        // Already on screen: take over from the still picture exactly as it is. Otherwise wait in the dark.
        const box = surface.current?.getBoundingClientRect();
        if (box && (box.top > window.innerHeight * 0.75 || box.bottom < 0)) director.hide();
        props.onReady();
        stir();
      });
    }
    if (more || state.hidden) invalidate();
  }, 1);

  return <primitive object={floor.root} />;
}

export default function FloorScene(props: FloorSceneProps) {
  const { surface, quality, onReady, onLost } = props;
  // Screens with large pixels get extra ones inside the lens, for smooth edges.
  const real = window.devicePixelRatio;
  const fine = quality === "high" && real < 1.5 ? real * 1.5 : real;
  const [start, most] = settings[quality].dpr;
  const begin = Math.min(fine, start);
  const [pace] = useState(() => new Pace(Math.min(fine, most) / begin, undefined, real / begin));
  const [share, setShare] = useState(1);
  const sharp = begin * share;
  const [phase, setPhase] = useState<"compiling" | "warming" | "ready">("compiling");
  const [onScreen, setOnScreen] = useState(true);

  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const observer = new IntersectionObserver((entries) => setOnScreen(entries.at(-1)?.isIntersecting ?? true), {
      rootMargin: "200px",
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [surface]);

  const compiled = useCallback(() => setPhase((now) => (now === "compiling" ? "warming" : now)), []);
  const paced = useCallback(() => setShare(pace.share), [pace]);
  const ready = useCallback(() => {
    setPhase("ready");
    onReady();
  }, [onReady]);
  // Nothing is drawn before the shaders are compiled, or while the model is off screen.
  const drawing = phase === "warming" || (phase === "ready" && onScreen);

  return (
    <Canvas
      frameloop={drawing ? "demand" : "never"}
      dpr={Math.min(real, sharp)}
      resize={{ scroll: false }}
      // Pointer input is handled on the surrounding element, so page scrolling keeps working.
      style={{ pointerEvents: "none" }}
      camera={{ fov: LENS, near: 0.3, far: 40 }}
      // The lens smooths edges itself, before it blurs and grades.
      gl={{ antialias: false, alpha: false, stencil: false, powerPreference: "high-performance" }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = CustomToneMapping;
        scene.background = new Color(0, 0, 0);
        watch(gl, onLost);
      }}
    >
      <Stage {...props} pace={pace} finest={quality === "high" ? Math.max(real, 2) / begin : 1} extra={Math.max(1, sharp / real)} onReady={ready} onCompiled={compiled} onPace={paced} />
    </Canvas>
  );
}
