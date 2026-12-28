import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";

declare const __EXAMPLES__: string[];

/** Puts an example on the page, with links to the others. */
export function show(example: ReactNode) {
  const wanted = new URLSearchParams(location.search).get("example");
  document.getElementById("list")!.replaceChildren(
    ...__EXAMPLES__.map((name) => {
      const link = Object.assign(document.createElement("a"), { href: `?example=${name}`, textContent: name });
      if (name === wanted) link.setAttribute("aria-current", "page");
      return link;
    }),
  );
  createRoot(document.getElementById("stage")!).render(example);
}

/** A dark studio with the slab of the floor viewer, 2.4 by 1.7 m. Its top lies at y = 0. */
export function Studio({ children }: { children?: ReactNode }) {
  return (
    <Canvas shadows camera={{ position: [2.4, 1.7, 2.9], fov: 32 }} gl={{ preserveDrawingBuffer: true }}>
      <color attach="background" args={["#050505"]} />
      <hemisphereLight args={["#e9eaec", "#0a1628", 0.6]} />
      <directionalLight position={[-2, 4, 1.5]} intensity={3} castShadow shadow-camera-left={-2} shadow-camera-right={2} />
      <OrbitControls target={[0, 0.25, 0]} />
      <mesh position-y={-0.1} receiveShadow>
        <boxGeometry args={[2.4, 0.2, 1.7]} />
        <meshStandardMaterial color="#3a3c3f" roughness={0.5} />
      </mesh>
      {children}
    </Canvas>
  );
}
