"use client";

import { Environment, Lightformer, useTexture } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
  ACESFilmicToneMapping,
  MathUtils,
  PCFSoftShadowMap,
  Raycaster,
  Vector2,
  type DirectionalLight,
  type Group,
  type PerspectiveCamera,
} from "three";
import type { LayerId } from "@/lib/floor-layers";
import type { Quality } from "@/lib/three-support";
import { buildFloor, modelCentre, textureFiles } from "./model";
import { useTurntable } from "./use-turntable";

const settings = {
  low: { dpr: 1.5, shadow: 1024, env: 128, anisotropy: 4 },
  high: { dpr: 2, shadow: 2048, env: 512, anisotropy: 8 },
} satisfies Record<Quality, object>;

const FOV = 26;
const DISTANCE = 12.5;
const REST = { yaw: -0.62, pitch: 0.47, zoom: 1 };
/** Turn made while the layers separate for the first time. */
const ENTRANCE_TURN = 1.15;

export interface FloorSceneProps {
  quality: Quality;
  surface: RefObject<HTMLDivElement | null>;
  selected: LayerId | null;
  exploded: boolean;
  /** True once the section has scrolled into view. */
  entered: boolean;
  onSelect: (id: LayerId | null) => void;
  onReady: () => void;
  onLost: () => void;
}

function Floor({ quality, surface, selected, exploded, entered, onSelect, onReady, onLost }: FloorSceneProps) {
  const { gl, size, invalidate, setDpr } = useThree();
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const { anisotropy, dpr } = settings[quality];
  const textures = useTexture(textureFiles(quality));
  const floor = useMemo(() => buildFloor(textures, quality, anisotropy), [textures, quality, anisotropy]);
  useEffect(() => () => floor.dispose(), [floor]);

  const pivot = useRef<Group>(null);
  const hovered = useRef<LayerId | null>(null);
  const caster = useMemo(() => new Raycaster(), []);
  const pick = (x: number, y: number) => {
    caster.setFromCamera(new Vector2(x, y), camera);
    const [first] = caster.intersectObjects(
      floor.parts.map((part) => part.hit),
      false,
    );
    return (first?.object.userData.id as LayerId | undefined) ?? null;
  };
  const hover = (id: LayerId | null) => {
    if (hovered.current === id) return;
    hovered.current = id;
    if (surface.current) surface.current.style.cursor = id ? "pointer" : "";
    invalidate();
  };

  const goal = useTurntable({
    surface,
    start: REST,
    onMove: invalidate,
    onTap: (x, y) => {
      const id = pick(x, y);
      onSelect(id === selected ? null : id);
    },
    onHover: (x, y) => hover(pick(x, y)),
    onLeave: () => hover(null),
  });

  const now = useRef({ yaw: REST.yaw - ENTRANCE_TURN, pitch: 0.3, zoom: 1, open: 0, focus: 0, frames: 0, slow: 0 });

  // A square around the model always fits, so the canvas lines up with the still picture.
  useEffect(() => {
    const aspect = size.width / size.height;
    const half = Math.tan(MathUtils.degToRad(FOV / 2));
    camera.fov = MathUtils.radToDeg(2 * Math.atan(aspect < 1 ? half / aspect : half));
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, invalidate]);

  useEffect(() => {
    invalidate();
  }, [selected, exploded, entered, invalidate]);

  useFrame((_, rawDelta) => {
    const state = now.current;
    const first = state.frames === 0;
    const delta = first ? 0 : Math.min(rawDelta, 1 / 20);
    state.frames += 1;

    // Same safeguard as the hero: fewer pixels first, then the still picture.
    if (state.frames > 8 && rawDelta > 1 / 22 && rawDelta < 0.5) {
      state.slow += 1;
      if (state.slow === 24) setDpr(Math.max(0.75, dpr * 0.65));
      if (state.slow === 110) onLost();
    }

    const target = goal.current;
    const openGoal = entered && exploded ? 1 : 0;
    const yawGoal = target.yaw - (entered ? 0 : ENTRANCE_TURN);
    let moving = 0;
    const ease = (key: "yaw" | "pitch" | "zoom" | "open" | "focus", to: number, rate: number) => {
      state[key] = MathUtils.damp(state[key], to, rate, delta);
      moving = Math.max(moving, Math.abs(state[key] - to));
    };
    ease("open", openGoal, 2.4);
    ease("yaw", yawGoal, target.dragging ? 16 : 4.2);
    ease("pitch", target.pitch, target.dragging ? 16 : 5);
    ease("zoom", target.zoom * MathUtils.lerp(0.86, 1, openGoal), 4);

    // Look a little towards the selected layer.
    const active = selected && floor.parts.find((part) => part.id === selected);
    ease("focus", active ? (active.lift * openGoal - 0.12) * 0.22 : -0.1 * openGoal, 4);

    // Layers part from the top, one shortly after another.
    floor.parts.forEach((part, index) => {
      const lag = ((floor.parts.length - 1 - index) / floor.parts.length) * 0.35;
      const amount = MathUtils.smootherstep(state.open, lag * 0.6, 1 - 0.02 * index);
      part.group.position.y = part.y + part.lift * amount;

      const isActive = part.id === selected;
      const isHovered = part.id === hovered.current;
      const fx = floor.fx[part.id];
      const dim = selected ? (isActive ? 1.12 : isHovered ? 0.55 : 0.3) : isHovered ? 1.18 : 1;
      const glow = isActive ? 1 : isHovered ? 0.45 : 0;
      fx.uDim.value = MathUtils.damp(fx.uDim.value, dim, 9, delta);
      fx.uGlow.value = MathUtils.damp(fx.uGlow.value, glow, 9, delta);
      moving = Math.max(moving, Math.abs(fx.uDim.value - dim), Math.abs(fx.uGlow.value - glow));
      if (part.edge) {
        part.edge.opacity = MathUtils.damp(part.edge.opacity, isActive ? 1 : 0, 9, delta);
        moving = Math.max(moving, Math.abs(part.edge.opacity - (isActive ? 1 : 0)));
      }
    });

    if (pivot.current) pivot.current.rotation.y = state.yaw;
    const distance = DISTANCE * state.zoom;
    camera.position.set(0, state.focus + Math.sin(state.pitch) * distance, Math.cos(state.pitch) * distance);
    camera.lookAt(0, state.focus, 0);

    gl.shadowMap.needsUpdate = true;
    if (state.frames === 3) onReady();
    if (state.frames < 4 || moving > 0.0008) invalidate();
  });

  return (
    <group ref={pivot}>
      <primitive object={floor.root} position-y={-modelCentre} />
    </group>
  );
}

function Lights({ quality }: { quality: Quality }) {
  const key = useRef<DirectionalLight>(null);
  const { shadow, env } = settings[quality];
  return (
    <>
      <directionalLight
        ref={key}
        position={[-3.6, 6.4, 3.2]}
        intensity={2.9}
        color="#f3f6fb"
        castShadow
        shadow-mapSize={[shadow, shadow]}
        shadow-radius={5}
        shadow-bias={-0.0004}
        shadow-normalBias={0.012}
        shadow-camera-left={-3.4}
        shadow-camera-right={3.4}
        shadow-camera-top={3.4}
        shadow-camera-bottom={-3.4}
        shadow-camera-near={1}
        shadow-camera-far={15}
      />
      <directionalLight position={[5, 1.5, -4]} intensity={0.9} color="#6fa8ff" />
      <directionalLight position={[3, -4, 3]} intensity={0.35} color="#3c6aa8" />
      {/* A dark studio with strip lights, drawn once: the reflections of a warehouse ceiling. */}
      <Environment frames={1} resolution={env} environmentIntensity={0.9}>
        <color attach="background" args={["#03060b"]} />
        {/* Placed where flat, glossy layers mirror them towards the camera. */}
        {[-5.2, -3.1, -1.2, 0.9, 2.7, 4.8].map((x, index) => (
          <Lightformer
            key={x}
            form="rect"
            intensity={[2, 5, 9, 4, 8, 2.5][index]}
            color="#dcebff"
            position={[x, 5.5, -9]}
            scale={[[0.2, 0.3, 0.5, 0.16, 0.34, 0.2][index]!, 9, 1]}
          />
        ))}
        <Lightformer form="rect" intensity={1.6} color="#a9c8f5" position={[0, 7, 3]} scale={[9, 4, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={2.2} color="#cfe2ff" position={[-7, 1.5, 2]} scale={[5, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.3} color="#4a8cff" position={[7, 1, -3]} scale={[6, 1.4, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.1} color="#c6d8ef" position={[3, 0.5, 9]} scale={[12, 2, 1]} target={[0, 0, 0]} />
      </Environment>
    </>
  );
}

export default function FloorScene(props: FloorSceneProps) {
  const [onScreen, setOnScreen] = useState(true);
  const { surface, quality, onLost } = props;

  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry?.isIntersecting ?? true), {
      rootMargin: "200px",
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [surface]);

  return (
    <Canvas
      frameloop={onScreen ? "demand" : "never"}
      dpr={[1, settings[quality].dpr]}
      resize={{ scroll: false }}
      // Pointer input is handled on the surrounding element, so page scrolling keeps working.
      style={{ pointerEvents: "none" }}
      camera={{ fov: FOV, near: 1, far: 40, position: [0, 4, DISTANCE] }}
      shadows={{ type: PCFSoftShadowMap, autoUpdate: false }}
      gl={{ antialias: true, alpha: true, stencil: false, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.domElement.addEventListener("webglcontextlost", onLost, { once: true });
      }}
    >
      <Lights quality={quality} />
      <Floor {...props} />
    </Canvas>
  );
}
