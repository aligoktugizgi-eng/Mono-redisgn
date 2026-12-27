import { MathUtils, Vector3, type PerspectiveCamera, type Ray } from "three";
import { aim } from "./hand";
import type { Floor, Part } from "./model";

/** Seconds per step of the simulation. Short enough for a thin layer to land on another one. */
const STEP = 1 / 240;
/** How far a layer jumps into the hand, so the grip can be felt before it is moved, and how far it can be raised, in metres. */
const reach = { grip: 0.035, most: 0.62 };
/** Stiffness of the hand. A slab of concrete follows more slowly than a film of resin. */
const grip = { light: 38, heavy: 13 };
/** A layer that hangs swings back to its place: how fast, and how soon it comes to rest. */
const swing = { light: 8, heavy: 6, calm: 0.4 };
/** One that stood on another falls back. A little slower than on earth, which makes it look larger. */
const fall = { pull: 7.4, bounce: 0.3, dead: 0.16 };
/** Hanging layers push each other away before they touch: from how close, and how hard, in metres. */
const cushion = { room: 0.17, push: 70 };
/** No throw is faster than this, in metres per second. */
const FASTEST = 3.2;

/** 0 for a film, 1 for the slab. */
const weight = ({ setup }: Part) => MathUtils.clamp((setup.tall - 0.03) / 0.4, 0, 1);

/**
 * Lifts a layer by hand. It follows the finger exactly, its neighbours give way, and when the hand lets go everything finds
 * its way back: layers that hang apart swing home, layers that lay on each other drop and settle. Heights only, because the
 * studio's shaders know every layer as a slab around the middle.
 */
export class Lift {
  private held: Part | undefined;
  /** The upright plane, seen face on, through the place where the hand took hold: how far away, and how far above the foot of the layer that place is. */
  private readonly plane = { away: 0, above: 0 };
  private readonly spot = new Vector3();
  private goal = 0;
  private awake = false;

  constructor(private readonly floor: Floor) {}

  get holds() {
    return this.held?.id;
  }

  /** Takes the layer under a ray. */
  take(ray: Ray, camera: PerspectiveCamera) {
    const { part, distance } = aim(this.floor, ray);
    if (!part) return;
    const at = ray.at(distance, this.spot);
    this.held = part;
    this.awake = true;
    this.plane.away = distance * ahead(ray, camera);
    this.plane.above = at.y - part.group.position.y;
    this.goal = part.group.position.y + reach.grip;
    return part.id;
  }

  /** Follows the hand: the place that was taken stays level with the finger, also while the model turns. */
  carry(ray: Ray, camera: PerspectiveCamera) {
    if (!this.held) return;
    const { away, above } = this.plane;
    const at = ray.origin.y + (away / Math.max(ahead(ray, camera), 0.1)) * ray.direction.y;
    // Towards the end of its reach a layer gets heavier, instead of stopping dead.
    const up = at - above + reach.grip - this.held.home;
    this.goal = this.held.home + (up > 0 ? reach.most * Math.tanh(up / reach.most) : up);
  }

  drop() {
    if (this.held) this.held.speed = MathUtils.clamp(this.held.speed, -FASTEST, FASTEST);
    this.held = undefined;
  }

  /** Everything back in its place at once. */
  settle() {
    this.held = undefined;
    this.awake = false;
    for (const part of Object.values(this.floor.parts)) part.heave = part.speed = 0;
  }

  /** Moves on by a frame. `open` is 0 for layers that lie on each other, 1 for layers that hang. True while anything moves. */
  step(seconds: number, open: number) {
    if (!this.awake) return false;
    const stack = Object.values(this.floor.parts)
      .filter(({ setup }) => setup.shown > 0.5)
      .sort((a, b) => a.home - b.home);
    const steps = Math.max(1, Math.round(Math.min(seconds, 0.05) / STEP));
    for (let i = 0; i < steps; i++) this.move(stack, Math.min(seconds, 0.05) / steps, open);
    const still = !this.held && stack.every(({ heave, speed }) => Math.abs(heave) < 6e-4 && Math.abs(speed) < 6e-3);
    if (still) this.settle();
    return !still;
  }

  private move(stack: readonly Part[], dt: number, open: number) {
    const { held, goal } = this;
    const foot = (part: Part) => part.home + part.heave;
    const head = (part: Part) => foot(part) + part.setup.tall;

    stack.forEach((part, i) => {
      let push: number;
      if (part === held) {
        const pace = MathUtils.lerp(grip.light, grip.heavy, weight(part));
        push = pace * pace * (goal - foot(part)) - 2 * pace * part.speed;
      } else {
        // What stands on the ground, or on another layer, falls. What hangs swings.
        const hangs = part.setup.lift > 0 ? open : 0;
        const pace = MathUtils.lerp(swing.light, swing.heavy, weight(part));
        push = hangs * (-pace * pace * part.heave - 2 * swing.calm * pace * part.speed) - (1 - hangs) * fall.pull;
        const below = stack[i - 1];
        const above = stack[i + 1];
        const room = cushion.room * open;
        if (hangs > 0 && below) push += hangs * pressure(foot(part) - head(below), room, part.home - below.home - below.setup.tall);
        if (hangs > 0 && above) push -= hangs * pressure(foot(above) - head(part), room, above.home - part.home - part.setup.tall);
      }
      part.speed += push * dt;
      part.heave += part.speed * dt;
    });

    // The hand is stronger than any layer: first everything makes way for the one it holds.
    const at = held ? stack.indexOf(held) : -1;
    if (at >= 0) {
      for (let i = at + 1; i < stack.length; i++) this.rest(stack[i]!, head(stack[i - 1]!), stack[i - 1]!.speed);
      for (let i = at - 1; i >= 0; i--) {
        const part = stack[i]!;
        const over = head(part) - foot(stack[i + 1]!);
        if (over <= 0) continue;
        part.heave -= over;
        part.speed = Math.min(part.speed, stack[i + 1]!.speed);
      }
    }
    // Then the ground is stronger than the hand.
    stack.forEach((part, i) => {
      const below = stack[i - 1];
      this.rest(part, below ? head(below) : 0, below ? below.speed : 0);
    });
  }

  /** Lands a part on what is under it, with a small bounce. */
  private rest(part: Part, height: number, speed: number) {
    const under = height - part.home - part.heave;
    if (under <= 0) return;
    part.heave += under;
    const hit = speed - part.speed;
    if (hit > 0) part.speed = speed + (hit > fall.dead && part !== this.held ? hit * fall.bounce : 0);
  }
}

/** How much of a ray's way leads straight ahead, seen from above. */
function ahead({ direction }: Ray, { matrixWorld: { elements: e } }: PerspectiveCamera) {
  const [x, z] = [-e[8]!, -e[10]!];
  return (direction.x * x + direction.z * z) / Math.max(Math.hypot(x, z), 1e-4);
}

/** How hard two layers push each other away. Layers that hang close together by design leave each other alone there. */
function pressure(gap: number, room: number, usual: number) {
  const from = Math.min(room, usual * 0.8);
  return gap < from ? cushion.push * (1 - Math.max(gap, 0) / from) ** 2 : 0;
}
