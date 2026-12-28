// React Postprocessing: focus, glow and dark corners in a few lines. The site has its own lens (src/components/three/lens.ts).
import { Bloom, DepthOfField, EffectComposer, Vignette } from "@react-three/postprocessing";
import { show, Studio } from "../bench";

show(
  <Studio>
    {[-0.7, 0, 0.7].map((x, i) => (
      <mesh key={x} position={[x, 0.16, x]} castShadow>
        <sphereGeometry args={[0.16, 48, 32]} />
        <meshPhysicalMaterial color={["#0a1628", "#1a2740", "#e9eaec"][i]} roughness={0.12} clearcoat={1} emissive="#e9eaec" emissiveIntensity={i === 2 ? 2 : 0} />
      </mesh>
    ))}
    <EffectComposer>
      <DepthOfField target={[0, 0.16, 0]} focalLength={0.02} bokehScale={5} />
      <Bloom mipmapBlur intensity={0.6} luminanceThreshold={1} />
      <Vignette darkness={0.6} />
    </EffectComposer>
  </Studio>,
);
