import { MathUtils, Raycaster, Vector2, Vector3, type PerspectiveCamera, type Ray } from "three";
import { HALF, type Floor, type Part } from "./model";

/** Where the lamp is held, seen from the point it lights, in metres. Its strength, and how eagerly it follows, comes and goes. */
const lamp = { x: -0.18, y: 0.5, z: 0.42, power: 1.6, pace: 9, fade: 4.5 };
/** Beside the model it lights the ground, but no further away than this. */
const FAR = 12;

/** A small lamp that follows the visitor's hand over the model. Matte concrete shows its relief in it, resin its depth. */
export class Hand {
  private on = false;
  /** The place on screen it points at, from -1 to 1, and the point in the studio it lights. */
  private readonly to = new Vector2();
  private readonly at = new Vector3();
  private readonly goal = new Vector3();
  private glow = 0;
  private readonly caster = new Raycaster();

  constructor(private readonly floor: Floor) {}

  point(x: number, y: number) {
    this.on = true;
    this.to.set(x, y);
  }

  leave() {
    this.on = false;
  }

  /** Moves on by a frame. `light` is the angle of the studio's lights, `power` what they give. True while it travels. */
  step(camera: PerspectiveCamera, light: number, power: number, seconds: number) {
    const { on, to, at, goal, caster } = this;
    const { value } = this.floor.shared.uHand;
    const wish = on ? power : 0;
    const dark = this.glow === 0;
    this.glow = MathUtils.damp(this.glow, wish, lamp.fade, seconds);
    if (wish === 0 && this.glow < 0.004) this.glow = 0;
    value.w = lamp.power * this.glow;
    if (this.glow === 0) return false;

    caster.setFromCamera(to, camera);
    const { origin, direction } = caster.ray;
    const { distance } = aim(this.floor, caster.ray);
    const ground = direction.y < 0 ? -origin.y / direction.y : FAR;
    caster.ray.at(Math.min(distance, ground, FAR), goal);
    // It lights up where the hand is, and glides from there.
    if (dark) at.copy(goal);
    for (const axis of ["x", "y", "z"] as const) at[axis] = MathUtils.damp(at[axis], goal[axis], lamp.pace, seconds);
    const [cos, sin] = [Math.cos(light), Math.sin(light)];
    value.x = cos * at.x - sin * at.z + lamp.x;
    value.y = at.y + lamp.y;
    value.z = sin * at.x + cos * at.z + lamp.z;
    return Math.abs(this.glow - wish) > 0.01 || at.distanceTo(goal) > 0.01;
  }
}

/** The first layer a ray meets, and how far away. Solved on the slabs themselves, which costs nothing. */
export function aim(floor: Floor, ray: Ray) {
  let nearest: { part: Part | null; distance: number } = { part: null, distance: Infinity };
  for (const part of Object.values(floor.parts)) {
    const distance = reach(ray, part);
    if (distance < nearest.distance) nearest = { part, distance };
  }
  return nearest;
}

/** Distance along the ray to a layer, or Infinity. Thin layers count as a little thicker, for fingers. */
function reach({ origin: o, direction: d }: Ray, { group, setup, cut }: Part) {
  if (setup.shown < 0.5) return Infinity;
  const width = group.scale.x;
  const foot = group.position.y;
  let enter = 0;
  let leave = Infinity;
  const clip = (from: number, step: number, low: number, high: number) => {
    const a = (low - from) / step;
    const b = (high - from) / step;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
  };
  clip(o.x, d.x, -HALF.x * width, HALF.x * width);
  clip(o.z, d.z, -HALF.z * width, HALF.z * width);
  clip(o.y, d.y, foot - 0.015, foot + setup.tall + 0.015);
  clip(o.x + o.z, d.x + d.z, -9, (HALF.x + HALF.z - cut) * width);
  return enter < leave ? enter : Infinity;
}
