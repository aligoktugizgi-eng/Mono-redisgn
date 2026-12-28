// React Three Rapier: quartz grains rain onto the slab and come to rest on each other. A click lets more fall.
import { CuboidCollider, InstancedRigidBodies, Physics } from "@react-three/rapier";
import { useMemo, useState } from "react";
import { show, Studio } from "../bench";

const COUNT = 260;

function Grains() {
  const grains = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, key) => ({
        key,
        position: [Math.random() - 0.5, 0.3 + key * 0.008, Math.random() - 0.5] as [number, number, number],
      })),
    [],
  );
  return (
    <InstancedRigidBodies instances={grains} colliders="hull" friction={0.9} restitution={0.05}>
      <instancedMesh args={[undefined, undefined, COUNT]} castShadow receiveShadow frustumCulled={false}>
        <icosahedronGeometry args={[0.04]} />
        <meshStandardMaterial color="#8f8b83" roughness={0.7} flatShading />
      </instancedMesh>
    </InstancedRigidBodies>
  );
}

function Rain() {
  const [round, setRound] = useState(0);
  return (
    <group onClick={() => setRound(round + 1)}>
      <Physics key={round}>
        <CuboidCollider args={[1.2, 0.1, 0.85]} position={[0, -0.1, 0]} />
        <Grains />
      </Physics>
    </group>
  );
}

show(
  <Studio>
    <Rain />
  </Studio>,
);
