import { Vector3, type Ray } from "three";
import { Rubber, SLICES } from "./rubber";

/** Seconds per step, and the most steps in one frame. A slow device shows slow motion rather than falling behind. */
const STEP = 1 / 600;
const MOST = 24;
const GRAVITY = 9.81;
/** Friction of rubber on the floor. */
const GRIP = 0.85;
/** Seconds it takes to fall asleep once hardly anything moves. The last wobble fades meanwhile. */
const REST = 0.9;
/** How fast the ring creeps back into its shape on the floor, per second, and how many seconds that takes to set in. */
const memory = { pace: 2.4, after: 1.2 };
/** How eagerly the ring follows a hand, and how much of the swinging that takes away. */
const pull = { pace: 17, drag: 0.55 };
/** How far around a finger the ring is gripped, in metres. */
const PINCH = 0.11;

/** What a hand holds, and where it wants it to be. */
interface Hold {
  to: Vector3;
  /** From where the hand took hold to what is between its fingers, which may lie a little deeper. */
  lever: Vector3;
  /** The points between the fingers and what each takes of the pull. */
  grip: { id: number; part: number }[];
}

export type Thing = "ring";

export interface Hit {
  thing: Thing;
  distance: number;
}

const [u, v, n, q] = Array.from({ length: 4 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3];

/**
 * The test floor: an elastic ring, and the hands that lift it.
 *
 * Follows XPBD by Macklin, Müller and Chentanez, without a library. Each step lets everything move freely, pushes
 * places back to where rubber and floor allow them to be, and takes the speeds from that. The steps are so short
 * that going through them once is enough. https://matthias-research.github.io/pages/
 */
export class World {
  readonly ring = new Rubber();
  /** How far from the middle of the stage the ring may go. */
  reach = 1.7;
  private readonly holds = new Map<number, Hold>();
  private left = 0;
  /** Seconds for which nothing has moved. */
  private quiet = 0;
  private asleep = false;
  private aloft = 0;
  /** Seconds since the ring came down and was let go. */
  private down = 0;

  /** Something hits the floor: where, how fast, and what. */
  onLand?: (thing: Thing, x: number, z: number, speed: number) => void;

  wake() {
    this.asleep = false;
    this.quiet = 0;
  }

  get resting() {
    return this.asleep;
  }

  /** Where a ray meets the ring. `room` makes it larger, for fingers. */
  meet({ origin, direction }: Ray, room = 0): Hit | null {
    const { slices } = this.ring;
    let distance = Infinity;
    // It is a chain of short rods.
    slices.forEach((from, i) => {
      const to = slices[(i + 1) % SLICES]!;
      u.subVectors(from.at, origin);
      v.subVectors(to.at, from.at);
      const [a, b] = [u.dot(direction), v.dot(direction)];
      u.addScaledVector(direction, -a);
      v.addScaledVector(direction, -b);
      const share = Math.min(1, Math.max(0, -u.dot(v) / Math.max(v.lengthSq(), 1e-9)));
      const inside = (from.radius + (to.radius - from.radius) * share + room) ** 2 - u.addScaledVector(v, share).lengthSq();
      const here = inside > 0 ? a + b * share - Math.sqrt(inside) : 0;
      if (here > 0) distance = Math.min(distance, here);
    });
    return distance < Infinity ? { thing: "ring", distance } : null;
  }

  /** A hand takes hold of the ring at a place. */
  take(hand: number, at: Vector3) {
    const { ring } = this;
    const hold: Hold = { to: at.clone(), lever: new Vector3(), grip: [] };
    let sum = 0;
    for (let id = 0; id < ring.at.length / 3; id++) {
      const part = Math.exp(-u.fromArray(ring.at, id * 3).distanceToSquared(at) / (2 * PINCH * PINCH));
      if (part < 0.02) continue;
      hold.grip.push({ id, part });
      sum += part;
    }
    for (const point of hold.grip) point.part /= sum;
    this.held(hold, hold.lever);
    hold.lever.sub(at);
    this.holds.set(hand, hold);
    this.wake();
  }

  /** Where a hand wants the ring to be. */
  move(hand: number, to: Vector3) {
    this.holds.get(hand)?.to.copy(to);
    this.wake();
  }

  /** Lets go. The ring keeps its speed. */
  drop(hand: number) {
    this.holds.delete(hand);
    this.wake();
  }

  holding(hand: number): Thing | undefined {
    return this.holds.has(hand) ? "ring" : undefined;
  }

  get busy() {
    return this.holds.size > 0;
  }

  /** Where the held place is now. Returns its speed in `u`. */
  private held({ grip }: Hold, to: Vector3) {
    const { ring } = this;
    to.set(0, 0, 0);
    u.set(0, 0, 0);
    for (const { id, part } of grip) {
      to.addScaledVector(v.fromArray(ring.at, id * 3), part);
      u.addScaledVector(v.fromArray(ring.speed, id * 3), part);
    }
    return to;
  }

  /** Moves on by a frame. False once everything has come to rest. */
  advance(seconds: number) {
    if (this.asleep) return false;
    this.left = Math.min(this.left + seconds, STEP * MOST);
    for (; this.left >= STEP; this.left -= STEP) this.step(STEP);

    const { ring } = this;
    ring.measure();
    let stir = 0;
    for (const value of ring.speed) stir += Math.abs(value) / ring.speed.length;
    this.quiet = stir < 0.03 && !this.busy ? this.quiet + seconds : 0;
    if (this.quiet > REST) {
      this.asleep = true;
      ring.speed.fill(0);
    }
    return true;
  }

  private step(h: number) {
    const { ring } = this;
    this.hands(h);
    this.border(h);
    ring.drift(h, GRAVITY);
    ring.relax(h);
    this.apart();
    const before = ring.pace.y;
    ring.land(h, GRIP);
    this.down = ring.touching && !this.busy ? this.down + h : 0;
    if (this.down) ring.recall(memory.pace * Math.min(1, this.down / memory.after) * h);
    ring.settle(h, Math.exp(((-12 * this.quiet) / REST) * h));

    if (ring.touching === 0) this.aloft += h;
    else {
      if (this.aloft > 0.12 && before < -0.5) this.onLand?.("ring", ring.middle.x, ring.middle.z, -before);
      this.aloft = 0;
    }
  }

  /** Each hand pulls like a strong, well damped spring, so the ring lags behind and swings. */
  private hands(h: number) {
    const { ring } = this;
    for (const hold of this.holds.values()) {
      this.held(hold, q);
      n.subVectors(hold.to, q).add(hold.lever);
      n.multiplyScalar(pull.pace * pull.pace).addScaledVector(u, -2 * pull.drag * pull.pace);
      n.y += GRAVITY;
      n.clampLength(0, 260).multiplyScalar(ring.mass * h);
      for (const { id, part } of hold.grip) ring.kick(id, n, part);
    }
  }

  /** Beyond the edge of the stage the floor seems to rise: the ring slows down and comes back. */
  private border(h: number) {
    const { speed, middle, pace } = this.ring;
    const far = Math.hypot(middle.x, middle.z);
    const over = far + 0.45 - this.reach;
    if (over <= 0) return;
    const out = (pace.x * middle.x + pace.z * middle.z) / far;
    const by = ((-over * 26 - Math.max(out, 0) * 7 - out * 1.5) * h) / far;
    for (let k = 0; k < speed.length; k += 3) {
      speed[k]! += middle.x * by;
      speed[k + 2]! += middle.z * by;
    }
  }

  /** Slices of the ring that meet each other. */
  private apart() {
    const { ring } = this;
    const { slices } = ring;
    for (let i = 0; i < SLICES; i++) {
      ring.core(i, u);
      for (let j = i + 7; j < Math.min(SLICES, i + SLICES - 6); j++) {
        ring.core(j, v);
        const room = (slices[i]!.radius + slices[j]!.radius) * 0.97;
        const gap = v.sub(u).length();
        if (gap >= room || gap < 1e-6) continue;
        const [a, b] = [ring.yieldsSlice(i), ring.yieldsSlice(j)];
        v.multiplyScalar((room - gap) / (gap * (a + b)));
        ring.shiftSlice(i, -v.x, -v.y, -v.z);
        ring.shiftSlice(j, v.x, v.y, v.z);
      }
    }
  }
}
