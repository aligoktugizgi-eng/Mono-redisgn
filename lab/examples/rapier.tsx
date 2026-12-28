// Rapier 0.21: a soft ring falls onto the slab. A click throws it up again.
// Its surface is drawn as beads. The site's own ring (src/components/three/bench/rubber.ts) does this with 4 KB instead of 1.6 MB.
import RAPIER from "@dimforge/rapier3d-compat";
import { useFrame } from "@react-three/fiber";
import { Suspense, use, useLayoutEffect, useMemo, useRef } from "react";
import { InstancedMesh, Object3D } from "three";
import { show, Studio } from "../bench";

const ready = RAPIER.init();

/** A closed ring. three's own torus repeats the points along its seam, which leaves it open for the solver. */
function ring(radius: number, tube: number, height: number, around = 40, across = 12) {
  const points: number[] = [];
  const faces: number[] = [];
  const at = (i: number, j: number) => (i % around) * across + (j % across);
  for (let i = 0; i < around; i += 1) {
    for (let j = 0; j < across; j += 1) {
      const [a, b] = [(i / around) * 2 * Math.PI, (j / across) * 2 * Math.PI];
      const r = radius + tube * Math.cos(b);
      points.push(r * Math.cos(a), height + r * Math.sin(a), tube * Math.sin(b));
      faces.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
    }
  }
  return [new Float32Array(points), new Uint32Array(faces)] as const;
}

function Ring() {
  use(ready);
  const beads = useRef<InstancedMesh>(null);
  const { world, body } = useMemo(() => {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    world.createCollider(RAPIER.ColliderDesc.cuboid(1.2, 0.1, 0.85).setTranslation(0, -0.1, 0));
    const made = RAPIER.SoftBodyDesc.volumetric(...ring(0.36, 0.1, 1.1), 0.1);
    if (!made) throw new Error("The ring could not be filled with cells");
    return { world, body: world.createSoftBody(made) };
  }, []);
  const count = body.numParticles();

  const place = () => {
    const points = body.particlePositions();
    const dummy = new Object3D();
    for (let i = 0; i < count; i += 1) beads.current!.setMatrixAt(i, (dummy.position.fromArray(points, i * 3), dummy.updateMatrix(), dummy.matrix));
    beads.current!.instanceMatrix.needsUpdate = true;
  };
  useLayoutEffect(place);
  useFrame(() => {
    world.step();
    place();
  });

  const up = () => {
    for (let i = 0; i < count; i += 1) body.applyParticleImpulse(i, { x: 0, y: 5 * body.particleMass(i), z: 0 }, true);
  };
  return (
    <instancedMesh ref={beads} args={[undefined, undefined, count]} castShadow frustumCulled={false} onClick={up}>
      <sphereGeometry args={[0.05, 12, 8]} />
      <meshStandardMaterial color="#1a2740" roughness={0.4} />
    </instancedMesh>
  );
}

show(
  <Studio>
    <Suspense>
      <Ring />
    </Suspense>
  </Studio>,
);
