import { Vector3, type Matrix4 } from "three";

/** Slices around the ring, and points around each slice. Between them runs a smooth spline, see materials.ts. */
export const SLICES = 28;
export const POINTS = 8;
/** Each slice has one more in its middle. */
const COLUMNS = POINTS + 1;
const COUNT = SLICES * COLUMNS;

/**
 * Size in metres. Like the ring of the logo it is not equally thick all round: its hole sits off centre.
 * `outer` is its outline, `tube` the radius of a slice, `lean` how much thicker the strong side is.
 */
export const shape = { outer: 0.635, tube: 0.16, lean: 0.026, strong: 2.36 };

/** Stiffness against stretching and against losing volume, and how fast a wobble dies away. Per density. */
const rubber = { stretch: 20, squeeze: 200, calm: 0.012 };

/**
 * How much of its way back out of the floor a place makes per step. All of it at once would lift its neighbours,
 * which would be pulled back in turn, and so on for ever.
 */
const EASE_OUT = 0.45;

/** How strongly a place that has lain on the floor for a while clings to it, and how long it takes to. */
const cling = { force: 0.13, after: 0.18 };

/** A spline runs closer to the middle than the points that shape it, by this share on a circle of n points. */
const fit = (n: number) => (2 + Math.cos((2 * Math.PI) / n)) / 3;
/** What each of three neighbours adds to the spline next to the middle one. */
const weights = [1 / 6, 2 / 3, 1 / 6] as const;

const [along, across, upright, one, other] = Array.from({ length: 5 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3];

/**
 * An elastic ring, built from small tetrahedra that behave like rubber: they resist stretching a little and
 * losing volume a lot, so whatever is pulled long gets thin. "Stable Neo-Hookean Materials", Macklin and Müller, 2021.
 */
export class Rubber {
  /** Places, those before the step, and speeds, three numbers each. */
  readonly at = new Float64Array(COUNT * 3);
  private readonly was = new Float64Array(COUNT * 3);
  readonly speed = new Float64Array(COUNT * 3);
  /** How easily a push moves each point. */
  private readonly light = new Float64Array(COUNT);
  readonly mass: number = 0;
  private readonly rest = new Float64Array(COUNT * 3);
  private readonly tets: Uint16Array;
  /** Inverse of each tetrahedron's shape at rest, then its volume. */
  private readonly forms: Float64Array;
  /** Nine points that shape each place on the surface, and what each of them adds. */
  readonly around = new Uint16Array(SLICES * POINTS * 9);
  readonly share = new Float64Array(9);
  /** How easily a push moves each place on the surface. */
  private readonly ease = new Float64Array(SLICES * POINTS);
  /** Seconds each place has lain on the floor. */
  private readonly lain = new Float64Array(SLICES * POINTS);
  /** Middle and radius of each slice. */
  readonly slices = Array.from({ length: SLICES }, () => ({ at: new Vector3(), radius: shape.tube }));
  /** Middle of the whole ring, and its speed. */
  readonly middle = new Vector3();
  readonly pace = new Vector3();
  /** How many places touch the floor. */
  touching = 0;
  private odd = false;
  /** Its centre of mass at rest. It lies towards the strong side. */
  private readonly heart = new Vector3();

  constructor() {
    const { rest, light, around, share, ease } = this;
    for (let i = 0; i < SLICES; i++) {
      const a = (i / SLICES) * 2 * Math.PI;
      const thick = shape.tube + shape.lean * Math.cos(a - shape.strong);
      const middle = shape.outer - thick;
      for (let j = 0; j < COLUMNS; j++) {
        // The first one lies at the bottom.
        const b = ((j - 1) / POINTS) * 2 * Math.PI - Math.PI / 2;
        const out = (middle + (j ? (Math.cos(b) * thick) / fit(POINTS) : 0)) / fit(SLICES);
        rest.set([Math.cos(a) * out, j ? (Math.sin(b) * thick) / fit(POINTS) : 0, Math.sin(a) * out], (i * COLUMNS + j) * 3);
      }
    }

    // Each wedge between two slices splits into three tetrahedra. Ordering its corners makes neighbours fit.
    const tets: number[] = [];
    for (let i = 0; i < SLICES; i++) {
      const here = i * COLUMNS;
      const next = ((i + 1) % SLICES) * COLUMNS;
      for (let j = 0; j < POINTS; j++) {
        const [a, b, c] = [0, 1 + j, 1 + ((j + 1) % POINTS)].sort((x, y) => x - y) as [number, number, number];
        tets.push(here + a, here + b, here + c, next + c);
        tets.push(here + a, here + b, next + b, next + c);
        tets.push(here + a, next + a, next + b, next + c);
      }
    }
    this.tets = new Uint16Array(tets);
    this.forms = new Float64Array((tets.length / 4) * 10);
    const corner = (n: number) => new Vector3().fromArray(rest, n * 3);
    const lumps = new Float64Array(COUNT);
    for (let n = 0; n < tets.length / 4; n++) {
      const ids = this.tets.subarray(n * 4, n * 4 + 4);
      const edges = () => [1, 2, 3].map((k) => corner(ids[k]!).sub(corner(ids[0]!))) as [Vector3, Vector3, Vector3];
      let [e, f, g] = edges();
      let volume = e.dot(new Vector3().crossVectors(f, g)) / 6;
      if (volume < 0) {
        [ids[2], ids[3]] = [ids[3]!, ids[2]!];
        [e, f, g] = edges();
        volume = -volume;
      }
      const [r, s, t] = [f.clone().cross(g), g.clone().cross(e), e.clone().cross(f)].map((v) => v.divideScalar(6 * volume)) as [Vector3, Vector3, Vector3];
      this.forms.set([r.x, r.y, r.z, s.x, s.y, s.z, t.x, t.y, t.z, volume], n * 10);
      for (const id of ids) lumps[id]! += volume / 4;
      this.mass += volume;
    }
    for (let n = 0; n < COUNT; n++) {
      light[n] = 1 / lumps[n]!;
      this.heart.addScaledVector(corner(n), lumps[n]! / this.mass);
    }

    for (let k = 0; k < 9; k++) share[k] = weights[Math.floor(k / 3)]! * weights[k % 3]!;
    for (let i = 0; i < SLICES; i++) {
      for (let j = 0; j < POINTS; j++) {
        const place = i * POINTS + j;
        for (let k = 0; k < 9; k++) {
          const id = ((i + Math.floor(k / 3) - 1 + SLICES) % SLICES) * COLUMNS + 1 + ((j + (k % 3) - 1 + POINTS) % POINTS);
          around[place * 9 + k] = id;
          ease[place]! += share[k]! ** 2 * light[id]!;
        }
      }
    }
  }

  /** Puts it down somewhere at rest, turned as `to` says. */
  place(to: Matrix4) {
    const point = new Vector3();
    for (let n = 0; n < COUNT; n++) point.fromArray(this.rest, n * 3).applyMatrix4(to).toArray(this.at, n * 3);
    this.speed.fill(0);
    this.lain.fill(0);
    this.measure();
  }

  /** Sends the whole ring off, turning. */
  fling(pace: Vector3, spin: Vector3) {
    this.settle(1);
    const arm = new Vector3();
    for (let k = 0; k < this.at.length; k += 3) {
      arm.fromArray(this.at, k).sub(this.middle);
      arm.crossVectors(spin, arm).add(pace).toArray(this.speed, k);
    }
  }

  /** The points on the surface, four numbers each, slice by slice in every row. */
  cage(to: Float32Array) {
    for (let j = 0; j < POINTS; j++) {
      for (let i = 0; i < SLICES; i++) {
        const from = (i * COLUMNS + 1 + j) * 3;
        const n = (j * SLICES + i) * 4;
        for (let k = 0; k < 3; k++) to[n + k] = this.at[from + k]!;
      }
    }
  }

  drift(h: number, gravity: number) {
    const { at, was, speed } = this;
    for (let n = 0; n < at.length; n += 3) {
      speed[n + 1]! -= gravity * h;
      for (let k = n; k < n + 3; k++) {
        was[k] = at[k]!;
        at[k]! += speed[k]! * h;
      }
    }
  }

  /** Takes the speeds from how far everything has come. `keep` is the share of them that stays. */
  settle(h: number, keep = 1) {
    const { at, was, speed, middle, pace } = this;
    middle.set(0, 0, 0);
    pace.set(0, 0, 0);
    for (let n = 0; n < COUNT; n++) {
      const k = n * 3;
      for (let i = k; i < k + 3; i++) speed[i] = ((at[i]! - was[i]!) / h) * keep;
      const part = 1 / (this.light[n]! * this.mass);
      middle.x += at[k]! * part;
      middle.y += at[k + 1]! * part;
      middle.z += at[k + 2]! * part;
      pace.x += speed[k]! * part;
      pace.y += speed[k + 1]! * part;
      pace.z += speed[k + 2]! * part;
    }
  }

  /** Middle and radius of every slice as they are now. */
  measure() {
    const { at, slices } = this;
    for (let i = 0; i < SLICES; i++) {
      const slice = slices[i]!;
      const first = (i * COLUMNS + 1) * 3;
      const { x, y, z } = slice.at.set(...this.mean(first));
      let size = 0;
      for (let k = first; k < first + POINTS * 3; k += 3) size += Math.hypot(at[k]! - x, at[k + 1]! - y, at[k + 2]! - z);
      slice.radius = (size / POINTS) * fit(POINTS);
    }
  }

  private mean(first: number): [number, number, number] {
    const sum: [number, number, number] = [0, 0, 0];
    for (let k = 0; k < POINTS * 3; k++) sum[k % 3]! += this.at[first + k]! / POINTS;
    return sum;
  }

  /** Lets every tetrahedron pull and push its corners towards the shape it had. */
  relax(h: number) {
    const { at, was, light, tets, forms } = this;
    const count = tets.length / 4;
    const stretch = 1 / (rubber.stretch * h * h);
    const squeeze = 1 / (rubber.squeeze * h * h);
    const calm = rubber.calm / h;
    /** Volume at which both forces are in balance. */
    const full = 1 + rubber.stretch / rubber.squeeze;
    // There and back again, so neither end of the row has the last word.
    this.odd = !this.odd;
    for (let step = 0; step < count; step++) {
      const n = this.odd ? step : count - 1 - step;
      const a = tets[n * 4]! * 3;
      const b = tets[n * 4 + 1]! * 3;
      const c = tets[n * 4 + 2]! * 3;
      const d = tets[n * 4 + 3]! * 3;
      const la = light[a / 3]!;
      const lb = light[b / 3]!;
      const lc = light[c / 3]!;
      const ld = light[d / 3]!;
      const q = n * 10;
      const r0 = forms[q]!, r1 = forms[q + 1]!, r2 = forms[q + 2]!;
      const s0 = forms[q + 3]!, s1 = forms[q + 4]!, s2 = forms[q + 5]!;
      const t0 = forms[q + 6]!, t1 = forms[q + 7]!, t2 = forms[q + 8]!;
      const volume = forms[q + 9]!;

      for (let part = 0; part < 2; part++) {
        const ox = at[a]!, oy = at[a + 1]!, oz = at[a + 2]!;
        const ex = at[b]! - ox, ey = at[b + 1]! - oy, ez = at[b + 2]! - oz;
        const fx = at[c]! - ox, fy = at[c + 1]! - oy, fz = at[c + 2]! - oz;
        const gx = at[d]! - ox, gy = at[d + 1]! - oy, gz = at[d + 2]! - oz;
        // How the material is stretched here, by columns.
        let ux = ex * r0 + fx * s0 + gx * t0, uy = ey * r0 + fy * s0 + gy * t0, uz = ez * r0 + fz * s0 + gz * t0;
        let vx = ex * r1 + fx * s1 + gx * t1, vy = ey * r1 + fy * s1 + gy * t1, vz = ez * r1 + fz * s1 + gz * t1;
        let wx = ex * r2 + fx * s2 + gx * t2, wy = ey * r2 + fy * s2 + gy * t2, wz = ez * r2 + fz * s2 + gz * t2;
        let wrong: number;
        let soft: number;
        if (part === 0) {
          wrong = Math.sqrt(ux * ux + uy * uy + uz * uz + vx * vx + vy * vy + vz * vz + wx * wx + wy * wy + wz * wz);
          const by = 1 / wrong;
          ux *= by; uy *= by; uz *= by;
          vx *= by; vy *= by; vz *= by;
          wx *= by; wy *= by; wz *= by;
          soft = stretch / volume;
        } else {
          const px = vy * wz - vz * wy, py = vz * wx - vx * wz, pz = vx * wy - vy * wx;
          wrong = ux * px + uy * py + uz * pz - full;
          const kx = wy * uz - wz * uy, ky = wz * ux - wx * uz, kz = wx * uy - wy * ux;
          const mx = uy * vz - uz * vy, my = uz * vx - ux * vz, mz = ux * vy - uy * vx;
          ux = px; uy = py; uz = pz;
          vx = kx; vy = ky; vz = kz;
          wx = mx; wy = my; wz = mz;
          soft = squeeze / volume;
        }
        // Which way each corner has to go.
        const bx = ux * r0 + vx * r1 + wx * r2, by = uy * r0 + vy * r1 + wy * r2, bz = uz * r0 + vz * r1 + wz * r2;
        const cx = ux * s0 + vx * s1 + wx * s2, cy = uy * s0 + vy * s1 + wy * s2, cz = uz * s0 + vz * s1 + wz * s2;
        const dx = ux * t0 + vx * t1 + wx * t2, dy = uy * t0 + vy * t1 + wy * t2, dz = uz * t0 + vz * t1 + wz * t2;
        const ax = -bx - cx - dx, ay = -by - cy - dy, az = -bz - cz - dz;
        const ease =
          la * (ax * ax + ay * ay + az * az) + lb * (bx * bx + by * by + bz * bz) + lc * (cx * cx + cy * cy + cz * cz) + ld * (dx * dx + dy * dy + dz * dz);
        // Every wobble warms rubber up a little, and that calms it down.
        const gone =
          ax * (ox - was[a]!) + ay * (oy - was[a + 1]!) + az * (oz - was[a + 2]!) +
          bx * (at[b]! - was[b]!) + by * (at[b + 1]! - was[b + 1]!) + bz * (at[b + 2]! - was[b + 2]!) +
          cx * (at[c]! - was[c]!) + cy * (at[c + 1]! - was[c + 1]!) + cz * (at[c + 2]! - was[c + 2]!) +
          dx * (at[d]! - was[d]!) + dy * (at[d + 1]! - was[d + 1]!) + dz * (at[d + 2]! - was[d + 2]!);
        const push = -(wrong + calm * gone) / ((1 + calm) * ease + soft);
        at[a] = ox + ax * push * la; at[a + 1] = oy + ay * push * la; at[a + 2] = oz + az * push * la;
        at[b]! += bx * push * lb; at[b + 1]! += by * push * lb; at[b + 2]! += bz * push * lb;
        at[c]! += cx * push * lc; at[c + 1]! += cy * push * lc; at[c + 2]! += cz * push * lc;
        at[d]! += dx * push * ld; at[d + 1]! += dy * push * ld; at[d + 2]! += dz * push * ld;
      }
    }
  }

  /**
   * Rubber remembers its shape and creeps back into it, by `share` of the way. This moves places without giving them
   * any speed, so wobbles die away and nothing starts to swing.
   */
  recall(share: number) {
    const { at, was, rest, light, mass, heart } = this;
    // How the ring is turned as a whole, from where its slices lie.
    along.set(0, 0, 0);
    across.set(0, 0, 0);
    for (let i = 0; i < SLICES; i++) {
      const a = (i / SLICES) * 2 * Math.PI;
      this.core(i, one);
      along.addScaledVector(one, Math.cos(a));
      across.addScaledVector(one, Math.sin(a));
    }
    one.addVectors(along.normalize(), across.normalize()).normalize();
    other.subVectors(along, across).normalize();
    along.addVectors(one, other).multiplyScalar(Math.SQRT1_2);
    across.subVectors(one, other).multiplyScalar(Math.SQRT1_2);
    upright.crossVectors(across, along);

    const middle = one.set(0, 0, 0);
    for (let n = 0; n < COUNT; n++) middle.addScaledVector(other.fromArray(at, n * 3), 1 / (light[n]! * mass));
    for (let n = 0; n < COUNT; n++) {
      const k = n * 3;
      other.copy(middle);
      other.addScaledVector(along, rest[k]! - heart.x).addScaledVector(upright, rest[k + 1]! - heart.y).addScaledVector(across, rest[k + 2]! - heart.z);
      const [x, y, z] = [(other.x - at[k]!) * share, (other.y - at[k + 1]!) * share, (other.z - at[k + 2]!) * share];
      at[k]! += x;
      at[k + 1]! += y;
      at[k + 2]! += z;
      was[k]! += x;
      was[k + 1]! += y;
      was[k + 2]! += z;
    }
  }

  /** Pushes a whole slice. */
  shiftSlice(slice: number, x: number, y: number, z: number) {
    const { at, light } = this;
    const by = 1 / COLUMNS;
    for (let id = slice * COLUMNS; id < (slice + 1) * COLUMNS; id++) {
      const part = by * light[id]!;
      at[id * 3]! += x * part;
      at[id * 3 + 1]! += y * part;
      at[id * 3 + 2]! += z * part;
    }
  }

  /** Adds to the speed of one point. */
  kick(id: number, way: Vector3, push: number) {
    const { speed } = this;
    const by = push * this.light[id]!;
    speed[id * 3]! += way.x * by;
    speed[id * 3 + 1]! += way.y * by;
    speed[id * 3 + 2]! += way.z * by;
  }

  yieldsSlice(slice: number) {
    let ease = 0;
    for (let id = slice * COLUMNS; id < (slice + 1) * COLUMNS; id++) ease += this.light[id]! / COLUMNS ** 2;
    return ease;
  }

  /** The middle of a slice, as it is within the step. */
  core(slice: number, to: Vector3) {
    return to.fromArray(this.at, slice * COLUMNS * 3);
  }

  /** The floor holds it up, brakes it, and lets go of it only with a tug where it has lain for a while. */
  land(h: number, grip: number) {
    const { at, was, around, share, light, ease, lain } = this;
    const most = cling.force * h * h;
    this.touching = 0;
    for (let place = 0; place < SLICES * POINTS; place++) {
      const own = around[place * 9 + 4]! * 3 + 1;
      if (at[own]! > 0.12) {
        lain[place] = 0;
        continue;
      }
      let y = 0, x = 0, z = 0;
      for (let k = 0; k < 9; k++) {
        const n = around[place * 9 + k]! * 3;
        const part = share[k]!;
        x += (at[n]! - was[n]!) * part;
        y += at[n + 1]! * part;
        z += (at[n + 2]! - was[n + 2]!) * part;
      }
      const held = lain[place]! > cling.after;
      if (y > 0 && !held) {
        lain[place] = 0;
        continue;
      }
      this.touching++;
      lain[place]! += h;
      let push = (-y * EASE_OUT) / ease[place]!;
      if (push < -most) {
        // Torn off.
        push = -most;
        lain[place] = 0;
      }
      const way = Math.hypot(x, z);
      // What clings does not slide either.
      const brake = way > 0 ? Math.min(1, (grip * (Math.abs(push) + (held ? most : 0)) * ease[place]!) / way) / ease[place]! : 0;
      for (let k = 0; k < 9; k++) {
        const id = around[place * 9 + k]!;
        const part = share[k]! * light[id]!;
        at[id * 3]! -= x * brake * part;
        at[id * 3 + 1]! += push * part;
        at[id * 3 + 2]! -= z * brake * part;
      }
    }
  }
}
