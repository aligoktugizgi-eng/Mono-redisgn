import { Quaternion, Vector3, type Matrix4, type Ray } from "three";
import { POINTS, Rubber, SLICES } from "./rubber";
import { Solid } from "./solid";

/** Seconds per step, and the most steps in one frame. A slow device shows slow motion rather than falling behind. */
const STEP = 1 / 600;
const MOST = 24;
const GRAVITY = 9.81;
/** Friction of rubber on the floor and on the other bodies. */
const GRIP = 0.85;
/** How fast a rolling ball loses speed, per second. */
const ROLLING = 0.55;
/** Slower than this, a body that lands stays down. */
const DEAD = 0.22;
/** Seconds it takes to fall asleep once hardly anything moves. The last wobble fades meanwhile. */
const REST = 0.9;
/** Nothing moves faster than this, however hard it is thrown. */
const FASTEST = 7.5;

/** How eagerly each kind of thing follows the hand, and how much of the swinging that takes away. */
const pull = { solid: { pace: 13, drag: 0.8, turn: 3.2 }, rubber: { pace: 17, drag: 0.55 } };
/** How far around a finger the ring is gripped, in metres. */
const PINCH = 0.11;

/** What a hand holds, where, and where it wants it to be. */
interface Hold {
  thing: Solid | Rubber;
  to: Vector3;
  /** On a solid: the place it is held at, as seen from its middle, before it was turned. */
  lever: Vector3;
  /** On the ring: the points between the fingers and what each takes of the pull. */
  grip: { id: number; part: number }[];
}

interface Touch {
  a: Solid;
  b: Solid | null;
  /** From the middle of each body to where they meet. */
  r: Vector3;
  s: Vector3;
  /** From b, or the floor, towards a. */
  way: Vector3;
  push: number;
  /** Speed at which they came together, below 0. */
  before: number;
}

export type Thing = "ring" | "ball" | "cube";

export interface Hit {
  thing: Thing;
  distance: number;
}

const axes = ["x", "y", "z"] as const;
const [u, v, w, n, t, q] = Array.from({ length: 6 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
const back = new Quaternion();

/** Corners of a cube, then the middles of its edges. */
const corners = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => new Vector3(x, y, z))));
const edges = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => new Vector3(x, y, z)))).filter(({ x, y, z }) => Math.abs(x) + Math.abs(y) + Math.abs(z) === 2);

/**
 * Everything on the test floor: an elastic ring, a steel ball and a cube of concrete, and the hands that lift them.
 *
 * Follows XPBD by Macklin, Müller and Chentanez, without a library. Each step lets everything move freely, pushes
 * places back to where rubber, floor and neighbours allow them to be, and takes the speeds from that. The steps are
 * so short that going through them once is enough. https://matthias-research.github.io/pages/
 */
export class World {
  readonly ring = new Rubber();
  /** Weights compared with rubber: steel seven times, concrete twice as heavy. */
  readonly ball = new Solid({ half: 0.235, round: true, mass: 0.38, bounce: 0.48, grip: 0.4 });
  readonly cube = new Solid({ half: 0.235, round: false, mass: 0.22, bounce: 0.2, grip: 0.62 });
  private readonly solids = [this.ball, this.cube] as const;
  /** How far from the middle of the stage things may go. */
  reach = 1.7;
  private readonly holds = new Map<number, Hold>();
  private readonly touches: Touch[] = Array.from({ length: 24 }, () => ({
    a: this.ball,
    b: null,
    r: new Vector3(),
    s: new Vector3(),
    way: new Vector3(),
    push: 0,
    before: 0,
  }));
  private used = 0;
  private left = 0;
  /** Seconds for which nothing has moved. */
  private quiet = 0;
  private asleep = false;
  private aloft = 0;
  /** Something hits the floor: where, how fast, and what. */
  onLand?: (thing: Thing, x: number, z: number, speed: number) => void;

  thing(name: Thing) {
    return this[name];
  }

  /** Puts everything somewhere at rest. */
  lay(ring: Matrix4) {
    this.ring.place(ring);
    this.wake();
  }

  wake() {
    this.asleep = false;
    this.quiet = 0;
  }

  get resting() {
    return this.asleep;
  }

  /** The first thing a ray meets. `room` makes everything larger, for fingers. */
  meet({ origin, direction }: Ray, room = 0): Hit | null {
    let best: Hit | null = null;
    const offer = (thing: Thing, distance: number) => {
      if (distance > 0 && distance < (best?.distance ?? Infinity)) best = { thing, distance };
    };
    const { ball, cube, ring } = this;
    u.subVectors(ball.at, origin);
    const along = u.dot(direction);
    const gap = (ball.half + room) ** 2 - (u.lengthSq() - along * along);
    if (gap > 0) offer("ball", along - Math.sqrt(gap));

    // Seen from the cube, its sides are level.
    back.copy(cube.turn).conjugate();
    u.subVectors(origin, cube.at).applyQuaternion(back);
    v.copy(direction).applyQuaternion(back);
    let enter = 0;
    let leave = Infinity;
    for (const axis of axes) {
      const [a, b] = [-1, 1].map((side) => (side * (cube.half + room) - u[axis]) / v[axis]) as [number, number];
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    if (enter < leave) offer("cube", enter);

    // The ring is a chain of short rods.
    ring.slices.forEach((from, i) => {
      const to = ring.slices[(i + 1) % SLICES]!;
      u.subVectors(from.at, origin);
      v.subVectors(to.at, from.at);
      const [a, b] = [u.dot(direction), v.dot(direction)];
      u.addScaledVector(direction, -a);
      v.addScaledVector(direction, -b);
      const share = Math.min(1, Math.max(0, -u.dot(v) / Math.max(v.lengthSq(), 1e-9)));
      const inside = (from.radius + (to.radius - from.radius) * share + room) ** 2 - u.addScaledVector(v, share).lengthSq();
      if (inside > 0) offer("ring", a + b * share - Math.sqrt(inside));
    });
    return best;
  }

  /** A hand takes hold of a thing at a place. */
  take(hand: number, name: Thing, at: Vector3) {
    const thing = this[name];
    const hold: Hold = { thing, to: at.clone(), lever: new Vector3(), grip: [] };
    if (thing instanceof Solid) {
      hold.lever.subVectors(at, thing.at).applyQuaternion(thing.turn.clone().conjugate());
    } else {
      let sum = 0;
      for (let id = 0; id < thing.at.length / 3; id++) {
        const part = Math.exp(-u.fromArray(thing.at, id * 3).distanceToSquared(at) / (2 * PINCH * PINCH));
        if (part < 0.02) continue;
        hold.grip.push({ id, part });
        sum += part;
      }
      for (const point of hold.grip) point.part /= sum;
      // The hand holds what is between its fingers, which may lie a little deeper.
      this.held(hold, hold.lever);
      hold.lever.sub(at);
    }
    this.holds.set(hand, hold);
    this.wake();
  }

  /** Where a hand wants its thing to be. */
  move(hand: number, to: Vector3) {
    this.holds.get(hand)?.to.copy(to);
    this.wake();
  }

  /** Lets go. Whatever was held keeps its speed. */
  drop(hand: number) {
    this.holds.delete(hand);
    this.wake();
  }

  holding(hand: number) {
    const hold = this.holds.get(hand);
    return hold && (hold.thing === this.ring ? "ring" : hold.thing === this.ball ? "ball" : "cube");
  }

  get busy() {
    return this.holds.size > 0;
  }

  /** Where the held place is now. Returns its speed in `u`. */
  private held({ thing, lever, grip }: Hold, to: Vector3) {
    if (thing instanceof Solid) {
      t.copy(lever).applyQuaternion(thing.turn);
      thing.speedAt(t, u);
      return to.addVectors(thing.at, t);
    }
    to.set(0, 0, 0);
    u.set(0, 0, 0);
    for (const { id, part } of grip) {
      to.addScaledVector(v.fromArray(thing.at, id * 3), part);
      u.addScaledVector(v.fromArray(thing.speed, id * 3), part);
    }
    return to;
  }

  /** Moves on by a frame. False once everything has come to rest. */
  advance(seconds: number) {
    if (this.asleep) return false;
    this.left = Math.min(this.left + seconds, STEP * MOST);
    for (; this.left >= STEP; this.left -= STEP) this.step(STEP);
    const { ring, solids } = this;
    ring.measure();
    let fastest = 0;
    for (const { speed, spin, half } of solids) fastest = Math.max(fastest, speed.length(), spin.length() * half);
    let stir = 0;
    for (const value of ring.speed) stir += Math.abs(value) / ring.speed.length;
    this.quiet = fastest < 0.02 && stir < 0.03 && !this.busy ? this.quiet + seconds : 0;
    if (this.quiet > REST) {
      this.asleep = true;
      ring.speed.fill(0);
      for (const { speed, spin } of solids) {
        speed.set(0, 0, 0);
        spin.set(0, 0, 0);
      }
    }
    return true;
  }

  private step(h: number) {
    const { ring, solids, ball, cube } = this;
    this.used = 0;
    this.hands(h);
    this.border(h);
    for (const solid of solids) {
      solid.speed.y -= GRAVITY * h;
      solid.speed.clampLength(0, FASTEST);
      solid.drift(h);
    }
    ring.drift(h, GRAVITY);

    ring.relax(h);
    this.apart();
    this.fall(ball);
    this.stand(cube);
    this.knock();
    this.press();
    this.wrap();
    const before = ring.pace.y;
    ring.land(h, GRIP);

    for (const solid of solids) solid.settle(h);
    ring.settle(h, Math.exp(((-12 * this.quiet) / REST) * h));
    this.rebound(h);
    if (ring.touching === 0) this.aloft += h;
    else {
      if (this.aloft > 0.12 && before < -0.5) this.onLand?.("ring", ring.middle.x, ring.middle.z, -before);
      this.aloft = 0;
    }
  }

  /** Each hand pulls like a strong, well damped spring, so heavy things lag behind and swing. */
  private hands(h: number) {
    for (const hold of this.holds.values()) {
      const { thing, to } = hold;
      this.held(hold, q);
      const solid = thing instanceof Solid;
      const { pace, drag } = solid ? pull.solid : pull.rubber;
      n.subVectors(to, q);
      if (!solid) n.add(hold.lever);
      n.multiplyScalar(pace * pace).addScaledVector(u, -2 * drag * pace);
      n.y += GRAVITY;
      n.clampLength(0, 260).multiplyScalar(thing.mass * h);
      if (solid) {
        t.copy(hold.lever).applyQuaternion(thing.turn);
        thing.kick(t, n, 1);
        thing.spin.multiplyScalar(Math.exp(-pull.solid.turn * h));
      } else for (const { id, part } of hold.grip) thing.kick(id, n, part);
    }
  }

  /** Beyond the edge of the stage the floor seems to rise: things slow down and come back. */
  private border(h: number) {
    const { ring, solids, reach } = this;
    const home = (at: Vector3, speed: Vector3, half: number) => {
      const far = Math.hypot(at.x, at.z);
      const over = far + half - reach;
      if (over <= 0) return null;
      const out = (speed.x * at.x + speed.z * at.z) / far;
      const by = (-over * 26 - Math.max(out, 0) * 7 - out * 1.5) * h;
      return n.set((at.x / far) * by, 0, (at.z / far) * by);
    };
    for (const { at, speed, half } of solids) {
      const by = home(at, speed, half);
      if (by) speed.add(by);
    }
    const by = home(ring.middle, ring.pace, 0.45);
    if (by) for (let k = 0; k < ring.speed.length; k += 3) {
      ring.speed[k]! += by.x;
      ring.speed[k + 2]! += by.z;
    }
  }

  /** Two solids, or a solid and the floor, get in each other's way. */
  private bump(a: Solid, b: Solid | null, r: Vector3, s: Vector3, way: Vector3, depth: number) {
    const touch = this.touches[this.used];
    if (!touch) return;
    this.used++;
    touch.a = a;
    touch.b = b;
    touch.r.copy(r);
    touch.s.copy(s);
    touch.way.copy(way);
    a.speedAt(r, w);
    if (b) w.sub(b.speedAt(s, v));
    touch.before = w.dot(way);
    touch.push = depth / (a.yields(r, way) + (b ? b.yields(s, way) : 0));
    a.shift(r, way, touch.push);
    b?.shift(s, way, -touch.push);
  }

  private fall(ball: Solid) {
    if (ball.at.y < ball.half) this.bump(ball, null, t.set(0, -ball.half, 0), t, n.set(0, 1, 0), ball.half - ball.at.y);
  }

  private stand(cube: Solid) {
    if (cube.at.y > cube.half * 1.8) return;
    for (const corner of corners) {
      t.copy(corner).multiplyScalar(cube.half).applyQuaternion(cube.turn);
      const y = cube.at.y + t.y;
      if (y < 0) this.bump(cube, null, t, t, n.set(0, 1, 0), -y);
    }
  }

  /** Ball against cube. */
  private knock() {
    const { ball, cube } = this;
    u.subVectors(ball.at, cube.at);
    if (u.length() > ball.half + cube.half * 1.74) return;
    u.applyQuaternion(back.copy(cube.turn).conjugate());
    v.copy(u).clampScalar(-cube.half, cube.half);
    n.subVectors(u, v);
    const gap = n.length();
    if (gap >= ball.half || gap < 1e-6) return;
    n.divideScalar(gap).applyQuaternion(cube.turn);
    q.copy(v).applyQuaternion(cube.turn);
    this.bump(ball, cube, t.copy(n).multiplyScalar(-ball.half), q, n, ball.half - gap);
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

  /** The ring against ball and cube, place by place, so it dents. */
  private press() {
    const { ring, solids } = this;
    for (const solid of solids) {
      const wide = solid.half * (solid.round ? 1 : 1.74) + 0.3;
      for (let i = 0; i < SLICES; i++) {
        if (ring.core(i, u).distanceToSquared(solid.at) > wide * wide) continue;
        for (let place = i * POINTS; place < (i + 1) * POINTS; place++) {
          ring.surface(place, q);
          u.subVectors(q, solid.at);
          let depth: number;
          if (solid.round) {
            const far = u.length();
            depth = solid.half - far;
            if (depth <= 0 || far < 1e-6) continue;
            n.copy(u).divideScalar(far);
          } else {
            u.applyQuaternion(back.copy(solid.turn).conjugate());
            const axis = axes.reduce((best, next) => (Math.abs(u[next]) > Math.abs(u[best]) ? next : best));
            depth = solid.half - Math.abs(u[axis]);
            if (depth <= 0) continue;
            n.set(0, 0, 0)[axis] = Math.sign(u[axis]);
            n.applyQuaternion(solid.turn);
          }
          // Where they meet, seen from the middle of the solid.
          t.subVectors(q, solid.at).addScaledVector(n, depth);
          const ease = ring.yields(place) + solid.yields(t, n);
          const push = depth / ease;
          // What slides along is braked.
          ring.surface(place, w, true);
          w.subVectors(q, w).sub(solid.travelAt(t, v));
          w.addScaledVector(n, -w.dot(n));
          const slid = w.length();
          ring.shift(place, n.x * push, n.y * push, n.z * push);
          solid.shift(t, n, -push);
          if (slid > 1e-7) {
            w.divideScalar(-slid);
            const brake = Math.min(slid, GRIP * push * ease) / (ring.yields(place) + solid.yields(t, w));
            ring.shift(place, w.x * brake, w.y * brake, w.z * brake);
            solid.shift(t, w, -brake);
          }
        }
      }
    }
  }

  /** Corners and edges of the cube are sharper than the places on the ring lie apart, so they look for themselves. */
  private wrap() {
    const { ring, cube } = this;
    if (ring.middle.distanceTo(cube.at) > 1.6) return;
    for (const points of [corners, edges]) {
      for (const point of points) {
        t.copy(point).multiplyScalar(cube.half).applyQuaternion(cube.turn);
        q.addVectors(cube.at, t);
        let deepest = 0;
        let slice = -1;
        for (let i = 0; i < SLICES; i++) {
          const depth = ring.slices[i]!.radius * 0.98 - ring.core(i, u).distanceTo(q);
          if (depth > deepest) [deepest, slice] = [depth, i];
        }
        if (slice < 0) continue;
        n.subVectors(q, ring.core(slice, u)).normalize();
        const push = deepest / (ring.yieldsSlice(slice) + cube.yields(t, n));
        cube.shift(t, n, push);
        ring.shiftSlice(slice, -n.x * push, -n.y * push, -n.z * push);
      }
    }
  }

  /** What was hard enough bounces, and friction turns sliding into rolling. */
  private rebound(h: number) {
    for (let i = 0; i < this.used; i++) {
      const { a, b, r, s, way, push, before } = this.touches[i]!;
      const between = () => {
        a.speedAt(r, w);
        return b ? w.sub(b.speedAt(s, v)) : w;
      };
      const kick = (along: Vector3, by: number) => {
        a.kick(r, along, by);
        b?.kick(s, along, -by);
      };
      const yields = (along: Vector3) => a.yields(r, along) + (b ? b.yields(s, along) : 0);
      const want = before < -DEAD ? -before * a.bounce : 0;
      kick(way, (want - between().dot(way)) / yields(way));

      const slip = between().addScaledVector(way, -w.dot(way));
      const fast = slip.length();
      if (fast > 1e-5) {
        const along = n.copy(slip).divideScalar(-fast);
        kick(along, Math.min(fast / yields(along), (Math.max(a.grip, b?.grip ?? 0) * push) / h));
      }
      if (b) continue;
      if (a.round) {
        const slower = Math.exp(-ROLLING * h);
        a.speed.x *= slower;
        a.speed.z *= slower;
        a.spin.multiplyScalar(slower);
      }
      if (before < -0.5) this.onLand?.(a.round ? "ball" : "cube", a.at.x + r.x, a.at.z + r.z, -before);
    }
  }
}
