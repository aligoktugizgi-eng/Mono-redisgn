// Rapier: quartz thrown onto the bed of the floor model until it lies still. assets/floor/textures.py draws it from above,
// and model.py takes the loose grains of the open step from it.
//   npm run quartz                      writes ../assets/floor/quartz.json
// The tile repeats: a grain near one edge has a double beyond the opposite edge, which pushes back just the same.
import RAPIER from "@dimforge/rapier3d-compat";
import { writeFileSync } from "node:fs";

/** One tile is 0.6 units of the floor model across. Here it is a hundred times larger, the size Rapier is made for. */
const [TILE, SCALE] = [0.6, 100];
const side = TILE * SCALE;
const [small, spread] = [0.3, 0.46];
const layers = 5;

let seed = 411;
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (low, high) => low + (high - low) * random();
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const direction = () => {
  const [y, turn] = [between(-1, 1), between(0, 2 * Math.PI)];
  const flat = Math.sqrt(1 - y * y);
  return [flat * Math.cos(turn), y, flat * Math.sin(turn)];
};

/** A crushed grain is what a few breaks leave of a lump: flat faces, each with its distance from the middle. */
function grain() {
  const faces = [];
  while (faces.length < 11) {
    const face = direction();
    if (faces.every(([other]) => dot(other, face) < 0.72)) faces.push([face, between(0.58, 1)]);
  }
  const corners = [];
  for (let i = 0; i < faces.length; i += 1)
    for (let j = i + 1; j < faces.length; j += 1)
      for (let k = j + 1; k < faces.length; k += 1) {
        const [[a, da], [b, db], [c, dc]] = [faces[i], faces[j], faces[k]];
        const bc = cross(b, c);
        const det = dot(a, bc);
        if (Math.abs(det) < 1e-3) continue;
        const [ca, ab] = [cross(c, a), cross(a, b)];
        const p = [0, 1, 2].map((n) => (da * bc[n] + db * ca[n] + dc * ab[n]) / det);
        if (Math.hypot(...p) < 1.7 && faces.every(([face, distance]) => dot(face, p) < distance + 1e-4)) corners.push(p);
      }
  // Three breaks can leave a long splinter. It would not lie like a grain.
  return Math.max(...corners.map((p) => Math.hypot(...p))) < 1.45 && corners.length > 11 ? { faces, corners } : grain();
}

await RAPIER.init();
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
world.timestep = 1 / 90;
world.createCollider(RAPIER.ColliderDesc.cuboid(side, 1, side).setTranslation(side / 2, -1, side / 2).setFriction(1));

// Each shape is one draw call in the model.
const shapes = Array.from({ length: 6 }, grain);
const grains = [];
const collider = (shape, r) => RAPIER.ColliderDesc.convexHull(new Float32Array(shapes[shape].corners.flat().map((v) => v * r))).setFriction(0.7).setRestitution(0.02);
const pitch = 2 * (small + spread) * 1.02;
const across = Math.floor(side / pitch);
for (let layer = 0; layer < layers; layer += 1)
  for (let i = 0; i < across; i += 1)
    for (let j = 0; j < across; j += 1) {
      const r = small + spread * random() ** 1.7;
      const shape = Math.floor(random() * shapes.length);
      const loose = pitch / 2 - r;
      const [axis, turn] = [direction(), between(0, Math.PI)];
      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(((i + 0.5) / across) * side + between(-loose, loose), 1 + layer * pitch * 1.05, ((j + 0.5) / across) * side + between(-loose, loose))
          .setRotation({ x: axis[0] * Math.sin(turn / 2), y: axis[1] * Math.sin(turn / 2), z: axis[2] * Math.sin(turn / 2), w: Math.cos(turn / 2) })
          // The resin holds what falls into it.
          .setLinearDamping(0.6)
          .setAngularDamping(1.2),
      );
      world.createCollider(collider(shape, r), body);
      grains.push({ body, shape, r, doubles: new Map() });
    }

/** Doubles follow their grain before every step. */
function mirror() {
  const edge = 1.6 * (small + spread);
  for (const one of grains) {
    const at = one.body.translation();
    const inside = { x: ((at.x % side) + side) % side, y: at.y, z: ((at.z % side) + side) % side };
    if (inside.x !== at.x || inside.z !== at.z) one.body.setTranslation(inside, false);
    const [x, z] = [inside.x < edge ? side : inside.x > side - edge ? -side : 0, inside.z < edge ? side : inside.z > side - edge ? -side : 0];
    const wanted = new Map([x && [`${x},0`, [x, 0]], z && [`0,${z}`, [0, z]], x && z && [`${x},${z}`, [x, z]]].filter(Boolean));
    for (const [key, body] of one.doubles) if (!wanted.has(key)) one.doubles.delete(key) && world.removeRigidBody(body);
    for (const [key, [dx, dz]] of wanted) {
      const place = { x: inside.x + dx, y: inside.y, z: inside.z + dz };
      let body = one.doubles.get(key);
      if (!body) {
        body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(place.x, place.y, place.z).setRotation(one.body.rotation()));
        world.createCollider(collider(one.shape, one.r), body);
        one.doubles.set(key, body);
      }
      body.setNextKinematicTranslation(place);
      body.setNextKinematicRotation(one.body.rotation());
    }
  }
}

const begin = Date.now();
const steps = Number(process.argv[2] ?? 900);
let pace = 0;
for (let step = 0; step < steps; step += 1) {
  mirror();
  world.step();
  if (step % 60 === 59) {
    pace = Math.max(...grains.map(({ body }) => Math.hypot(...Object.values(body.linvel()))));
    console.log(`${step + 1} steps, ${((Date.now() - begin) / 1000).toFixed(0)} s, fastest grain ${pace.toFixed(3)}`);
  }
}
mirror();

const round = (value, digits = 5) => Number(value.toFixed(digits));
const settled = grains.map(({ body, shape, r }) => {
  const [at, turn] = [body.translation(), body.rotation()];
  return [shape, ...[r, at.x, at.y, at.z].map((v) => round(v / SCALE, 6)), ...[turn.x, turn.y, turn.z, turn.w].map((v) => round(v))];
});
const file = new URL("../assets/floor/quartz.json", import.meta.url);
writeFileSync(file, JSON.stringify({ tile: TILE, shapes: shapes.map(({ faces }) => faces.map(([face, distance]) => [...face, distance].map((v) => round(v)))), grains: settled }));
const heights = settled.map((one) => one[3]).sort((a, b) => a - b);
console.log(`${grains.length} grains of ${shapes.length} shapes, the highest ${heights.at(-1)}, half of them above ${heights[heights.length >> 1]}`);
