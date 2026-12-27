"use client";

import { useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Color,
  CustomToneMapping,
  Group,
  HalfFloatType,
  LinearMipmapLinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Vector3,
  WebGLRenderTarget,
} from "three";
import type { Quality } from "@/lib/three-support";
import { applyFraming, cameraHome, framings } from "./framing";
import { createBakedMaterial, createFloorMaterial, createLampMaterial, door, lamps } from "./materials";

const MODEL = "/models/aisle.glb";
const INTRO_SECONDS = 5;

const settings = {
  low: { dpr: 1.5, mirror: 0.35, taps: 9 },
  high: { dpr: 1.75, mirror: 0.6, taps: 13 },
} satisfies Record<Quality, object>;

interface SceneProps {
  quality: Quality;
  /** Mirrored by CSS in Arabic, so pointer movement is mirrored too. */
  flip: boolean;
  onReady: () => void;
  /** Called when live 3D should stop and the still picture should return. */
  onLost: () => void;
}

function buildLights() {
  const group = new Group();
  const strip = new PlaneGeometry(lamps.width, lamps.length).rotateX(Math.PI / 2);
  const stripMaterial = createLampMaterial(lamps.color.clone().multiplyScalar(lamps.power));
  for (let i = 0; i < lamps.count; i++) {
    const mesh = new Mesh(strip, stripMaterial);
    mesh.position.set(0, lamps.height, -(i * lamps.gap + lamps.first));
    group.add(mesh);
  }
  const exit = new Mesh(new PlaneGeometry(door.width, door.height), createLampMaterial(door.color.clone().multiplyScalar(door.power)));
  exit.position.set(0, door.height / 2, -door.distance);
  group.add(exit);
  return group;
}

function AisleScene({ quality, flip, onReady, onLost }: SceneProps) {
  const { gl, scene, size, invalidate, setDpr } = useThree();
  const { taps, mirror: mirrorScale, dpr } = settings[quality];
  // Second and third arguments: no Draco, Meshopt decoder bundled with the page.
  const model = useGLTF(MODEL, false, true);

  const parts = useMemo(() => {
    const shared = { uLaserZ: { value: 2 }, uLaser: { value: 0 } };
    const target = new WebGLRenderTarget(4, 4, {
      type: HalfFloatType,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
    });
    const baked = createBakedMaterial(shared);
    const world = new Group();
    const racks = model.scene.clone();
    racks.traverse((object) => {
      if (object instanceof Mesh) object.material = baked;
    });
    const lights = buildLights();
    world.add(racks, lights);
    const floorMaterial = createFloorMaterial(shared, target.texture, taps);
    const floor = new Mesh(new PlaneGeometry(9, 90).rotateX(-Math.PI / 2).translate(0, 0, -38), floorMaterial);
    const camera = new PerspectiveCamera(50, 1, 0.05, 120);
    camera.position.set(cameraHome.x, cameraHome.y, cameraHome.z);
    return { shared, target, baked, world, lights, floor, floorMaterial, camera };
  }, [model, taps]);

  useEffect(
    () => () => {
      parts.target.dispose();
      parts.baked.dispose();
      parts.floorMaterial.dispose();
      parts.floor.geometry.dispose();
      parts.world.traverse((object) => {
        if (object instanceof Mesh && object.material instanceof MeshBasicMaterial) {
          object.geometry.dispose();
          object.material.dispose();
        }
      });
    },
    [parts],
  );

  // Match the still picture's crop, and size the mirror to the canvas.
  useEffect(() => {
    const framing = window.matchMedia("(orientation: landscape)").matches ? framings.wide : framings.tall;
    applyFraming(parts.camera, framing, size.width, size.height);
    const width = Math.max(8, Math.round(size.width * dpr * mirrorScale));
    const height = Math.max(8, Math.round(size.height * dpr * mirrorScale));
    parts.target.setSize(width, height);
    invalidate();
  }, [parts, size, dpr, mirrorScale, invalidate]);

  const goal = useRef({ x: 0, y: 0, scroll: 0 });
  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      goal.current.x = (event.clientX / window.innerWidth - 0.5) * (flip ? -1 : 1);
      goal.current.y = event.clientY / window.innerHeight - 0.5;
      invalidate();
    };
    const onScroll = () => {
      goal.current.scroll = Math.min(window.scrollY / window.innerHeight, 1);
      invalidate();
    };
    onScroll();
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [flip, invalidate]);

  const clock = useRef({ time: 0, frames: 0, slow: 0 });
  const next = useMemo(() => new Vector3(), []);

  // Priority 1 takes over rendering: first the mirrored aisle, then the visible one.
  useFrame((_, rawDelta) => {
    const state = clock.current;
    const { camera, world, lights, floor, floorMaterial, shared, target } = parts;
    const first = state.frames === 0;
    // After a pause the browser reports one long frame. Do not jump.
    const delta = first ? 0 : Math.min(rawDelta, 1 / 20);
    state.frames += 1;
    state.time += delta;

    // If the device struggles during the intro, halve the pixels once, then give up on 3D.
    // 1/24 s leaves room for phones that cap at 30 frames a second in low power mode.
    if (state.frames > 5 && state.time < INTRO_SECONDS && rawDelta > 1 / 24) {
      state.slow += 1;
      if (state.slow === 20) setDpr(Math.max(0.75, dpr * 0.7));
      if (state.slow === 70) onLost();
    }

    const intro = MathUtils.smootherstep(state.time, 0.4, INTRO_SECONDS);
    const { x, y, scroll } = goal.current;
    next.set(
      cameraHome.x + x * 0.5 * intro,
      cameraHome.y - y * 0.24 * intro,
      cameraHome.z - intro * 1.6 - scroll * 5,
    );
    camera.position.x = MathUtils.damp(camera.position.x, next.x, 2.6, delta);
    camera.position.y = MathUtils.damp(camera.position.y, next.y, 2.6, delta);
    camera.position.z = MathUtils.damp(camera.position.z, next.z, 3.2, delta);

    // One levelling pass down the aisle, which then rests as a faint datum.
    shared.uLaserZ.value = MathUtils.lerp(1, -15, intro) - scroll * 8;
    shared.uLaser.value = MathUtils.smoothstep(state.time, 0.4, 1.2) * MathUtils.lerp(1, 0.45, intro);

    camera.updateMatrixWorld();
    const pixels = gl.getDrawingBufferSize(floorMaterial.uniforms.uResolution!.value);
    // The camera never tilts, so the horizon is where a level ray lands.
    const horizon = 0.5 - camera.projectionMatrix.elements[9]! / 2;
    floorMaterial.uniforms.uHorizon!.value = horizon;

    // The floor works out the lights itself, so its mirror image shows only the racks.
    floor.visible = lights.visible = false;
    world.scale.y = -1;
    world.updateMatrixWorld();
    gl.setRenderTarget(target);
    gl.render(scene, camera);

    gl.setRenderTarget(null);
    floor.visible = lights.visible = true;
    world.scale.y = 1;
    world.updateMatrixWorld();
    gl.render(scene, camera);

    if (first && pixels.x > 0) onReady();
    // Keep drawing only while something is still moving.
    if (state.time < INTRO_SECONDS || camera.position.distanceToSquared(next) > 1e-6) invalidate();
  }, 1);

  return (
    <>
      <primitive object={parts.world} />
      <primitive object={parts.floor} />
    </>
  );
}

export default function HeroScene({ quality, flip, onReady, onLost }: SceneProps) {
  const holder = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(true);
  const { dpr } = settings[quality];

  // No drawing at all once the hero has scrolled away.
  useEffect(() => {
    const element = holder.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry?.isIntersecting ?? true));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={holder} className="size-full">
      <Canvas
        frameloop={onScreen ? "demand" : "never"}
        dpr={[1, dpr]}
        resize={{ scroll: false }}
        gl={{ antialias: true, alpha: false, stencil: false, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.toneMapping = CustomToneMapping;
          gl.toneMappingExposure = 2 ** 0.35;
          gl.domElement.addEventListener("webglcontextlost", onLost, { once: true });
        }}
      >
        <color attach="background" args={["#020203"]} />
        <AisleScene quality={quality} flip={flip} onReady={onReady} onLost={onLost} />
      </Canvas>
    </div>
  );
}
