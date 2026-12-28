// React Spring: a click on the floor lifts its layers apart, each with its own weight.
import { a, useSprings } from "@react-spring/three";
import { useState } from "react";
import { show, Studio } from "../bench";

const layers = [
  { color: "#4a4c4f", height: 0.05, mass: 3 },
  { color: "#8f8b83", height: 0.03, mass: 1.6 },
  { color: "#1a2740", height: 0.02, mass: 0.8 },
];

function Floor() {
  const [open, setOpen] = useState(false);
  const springs = useSprings(
    layers.length,
    layers.map(({ mass, height }, i) => ({
      y: layers.slice(0, i).reduce((sum, layer) => sum + layer.height, 0) + height / 2 + (open ? (i + 1) * 0.22 : 0),
      config: { mass, tension: 170, friction: 24 },
    })),
  );
  return (
    <group onClick={() => setOpen(!open)}>
      {layers.map(({ color, height }, i) => (
        <a.mesh key={color} position-y={springs[i]!.y} castShadow receiveShadow>
          <boxGeometry args={[2.4, height, 1.7]} />
          <meshStandardMaterial color={color} roughness={i === 2 ? 0.15 : 0.7} />
        </a.mesh>
      ))}
    </group>
  );
}

show(
  <Studio>
    <Floor />
  </Studio>,
);
