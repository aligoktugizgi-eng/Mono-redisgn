import { MathUtils, type PerspectiveCamera, type Ray } from "three";
import { systemIds, type SystemId } from "@/lib/floor-systems";
import { gsap } from "@/lib/gsap";
import { fronts, HALF, type Animate, type Floor, type Part } from "./model";
import { Rig, type View } from "./rig";
import { casting, closeups, opening, partIds, stairs, systems, whole, wide, type PartId } from "./systems";

/** Path of the levelling laser across a layer, and its resting place out of sight. */
const laser = { from: -1.75, to: 1.75, off: -9 };
/** Light left in the studio before the entrance. */
const DUSK = 0.1;
/** How far the lights fall behind when the camera turns. Reflections glide instead of sticking. */
const LAG = 0.34;
/** Depth of field: blur far behind the focus from the widest view, and how fast the focus travels to another layer. */
const iris = { open: 0.011, pull: 3.2 };
/** The long lights come on one after the other. */
const tubes = ["x", "y", "z", "w"] as const;
const strike = { duration: 0.7, gap: 0.16, ease: "power2.out" };
/** The floor is built up layer by layer: seconds per layer, and how much later the next one starts. */
const pouring = { duration: 1.35, gap: 0.34, ease: "power1.inOut" };
/** Layers part with a soft start and a long settle, and come to rest on each other gently. */
const parting = { duration: 2.1, ease: "power1.out" };
const joining = { duration: 1.1, ease: "sine.inOut" };

/** Layers that hang apart are never quite still: how far each one rises and sinks in metres, how fast, and how gently it starts. */
const hang = { topcoat: 0.008, coating: 0.006, primer: 0.0045, base: 0.0035, underlay: 0, speed: 0.62, pace: 0.9 };
/** After a hand has let go, the slow travel sets in again: seconds until then, and its reach. */
const idle = { after: 2.4, reach: 0.4 };

/**
 * Stages the model: camera, studio light, the gap between layers and the materials all move
 * together on GSAP timelines. The page only says what should be on show.
 */
export class Director {
  readonly rig = new Rig(wide);
  /** What the lens is set to. Sharpness follows the picked layer. */
  readonly optics = { distance: wide.dist, aperture: iris.open };
  /** 0 with the floor assembled, 1 with the layers apart. */
  open = 1;
  power = 1;
  private system: SystemId | undefined;
  private row = 0;
  /** Counts the visitor's picks. The same layer picked again leads back out of its close-up. */
  private picks = 0;
  private close = false;
  private apart = true;
  private hovered: PartId | null = null;
  /** What is in focus: a height, and how far towards the camera the layer reaches there. */
  private readonly sharp = { height: 0, front: 0 };
  /** False until the entrance has begun, so nothing is picked out in the dark. */
  private lit = true;
  /** Nothing is picked out while layers are being poured either. */
  private pouring = false;
  private scene: gsap.core.Timeline | undefined;
  /** A hand has turned the camera, so running scenes leave the angle alone until the next wish. */
  private held = false;
  private waiting: gsap.core.Tween | undefined;
  private readonly swing = { reach: 0, time: 0 };

  constructor(
    private readonly floor: Floor,
    private readonly redraw: () => void,
    /** Everything changes at once, without travel. */
    private readonly calm: boolean,
  ) {}

  /** Whether a layer is picked out: not in the dark, and not while the floor is being poured. */
  get shows() {
    return this.lit && !this.pouring;
  }

  private get picked(): PartId {
    return systems[this.system ?? "coating"].rows[this.row] ?? "coating";
  }

  private to(target: object, values: gsap.TweenVars) {
    return gsap.to(target, { overwrite: "auto", onUpdate: this.redraw, ...values, ...(this.calm && { duration: 0, delay: 0 }) });
  }

  private shoot(to: Partial<View>, pace?: "intro") {
    if (this.held) this.rig.reframe(to, pace);
    else if (this.calm) this.rig.cut(to);
    else this.rig.shoot(to, pace);
    this.redraw();
  }

  private float(reach: number) {
    if (this.held || this.calm) return;
    this.rig.float(reach);
    this.redraw();
  }

  /** Called when a visitor starts turning the model by hand. From a close-up the camera makes room for all of it. */
  grab() {
    this.held = true;
    this.waiting?.kill();
    if (!this.close) return;
    this.close = false;
    this.rig.reframe(this.apart ? wide : whole);
  }

  /** The hand has let go. After a moment the camera drifts again, around where the visitor left it. */
  letGo() {
    this.waiting?.kill();
    if (this.calm) return;
    this.waiting = gsap.delayedCall(idle.after, () => {
      this.rig.float(idle.reach);
      this.redraw();
    });
  }

  /** Back to the first view, from a close-up or from wherever a hand has turned the model. */
  reset() {
    if (!this.held && !this.close) return;
    this.held = this.close = false;
    this.waiting?.kill();
    this.shoot(this.apart ? wide : { ...whole, az: wide.az });
    this.float(0.8);
  }

  /** Lights down, camera low by the broken corner of the bare slab: how the section waits to be scrolled to. */
  hide() {
    if (this.calm) return;
    this.lit = false;
    this.open = 0;
    this.power = DUSK;
    this.floor.shared.uTubes.value.set(0, 0, 0, 0);
    this.strip();
    this.rig.cut(opening);
    this.light(0);
  }

  /** The bare slab, or the bare ground, before anything has been poured. */
  private strip() {
    for (const id of systemIds) for (const front of this.floor.pours(id).flat()) front.value = fronts.set;
    for (const front of this.floor.pours(this.system ?? "coating").flat()) front.value = fronts.dry;
    this.pouring = true;
  }

  /** Pours every layer over the one before, from the primer up. Returns when the last one arrives. */
  private pour(scene: gsap.core.Timeline, start: number) {
    const { duration, gap, ease } = pouring;
    const layers = this.floor.pours(this.system ?? "coating").flat();
    // Steps of the same coating follow each other faster.
    const step = (gap * 2.6) / Math.max(2.6, layers.length - 1);
    layers.forEach((front, i) => {
      scene.to(front, { value: fronts.done, duration, ease }, start + i * step);
      scene.set(front, { value: fronts.set });
    });
    const end = start + (layers.length - 1) * step + duration;
    scene.call(() => void (this.pouring = false), undefined, end);
    return end;
  }

  private strike(scene: gsap.core.Timeline, start: number) {
    const { duration, gap, ease } = strike;
    tubes.forEach((tube, i) => scene.to(this.floor.shared.uTubes.value, { [tube]: 1, duration, ease }, start + i * gap));
  }

  /** The entrance: the hall lights up, the floor is poured layer by layer, and the layers rise apart. */
  enter() {
    if (this.lit) return this.float(1);
    this.lit = true;
    const scene = (this.scene = gsap.timeline({ onUpdate: this.redraw }));
    this.strike(scene, 0);
    scene
      .to(this, { power: 1, duration: 1.8, ease: "power2.inOut" }, 0.1)
      .call(() => this.shoot(casting, "intro"), undefined, 0.15);
    const poured = this.pour(scene, 0.75);
    scene
      // The camera makes room first.
      .call(() => this.shoot(this.apart ? wide : whole, "intro"), undefined, poured - 1)
      .to(this, { open: this.apart ? 1 : 0, ...parting, duration: 2.6 }, poured - 0.2)
      .call(() => this.light(1.1), undefined, poured + 0.9)
      .call(() => this.sweep(), undefined, poured + 1.4)
      .call(() => this.float(1), undefined, poured + 1.6);
  }

  /** Puts a system and one of its layers on show. */
  show(system: SystemId, row: number, picks = 0) {
    const before = this.system;
    const same = row === this.row;
    const picked = picks !== this.picks;
    this.system = system;
    this.row = row;
    this.picks = picks;
    if (before === undefined) {
      this.floor.dress(system, (target, values) => Object.assign(target, values));
      this.light(0);
    } else if (before !== system) this.change();
    else if (picked) this.focus(!same || !this.close);
    this.redraw();
  }

  /** Dives to the picked layer, or back out to the whole model. */
  private focus(close: boolean) {
    if (!this.lit) return;
    this.held = false;
    this.close = close;
    this.finish();
    this.light(0.8);
    if (close) this.sweep();
    this.shoot(close ? this.closeup() : this.apart ? wide : whole);
    this.float(close ? 0.5 : 0.8);
  }

  private closeup(): View {
    const { setup } = this.floor.parts[this.picked];
    const shot = this.apart ? closeups[this.picked] : stairs;
    return { ...shot, y: shot.y + setup.rest + (this.apart ? setup.lift : 0) + setup.tall / 2 };
  }

  /** From one floor to the next: the layers close, the hall goes dark, and the new floor is poured on the bare slab. */
  private change() {
    const { system, floor } = this;
    if (!system) return;
    this.held = this.close = false;
    this.scene?.kill();
    const dress = () => {
      floor.dress(system, (target, values) => {
        gsap.killTweensOf(target);
        Object.assign(target, values);
      });
      this.redraw();
    };
    if (this.calm || !this.lit) {
      dress();
      if (!this.lit) this.strip();
      this.light(0);
      return;
    }
    const lamps = floor.shared.uTubes.value;
    const open = this.apart ? 1 : 0;
    this.pouring = true;
    this.light(0.4);
    this.shoot(casting);
    const scene = (this.scene = gsap.timeline({ onUpdate: this.redraw }));
    scene
      .to(this, { open: 0, ...joining, duration: 0.95 }, 0)
      .to(this, { power: 0.04, duration: 0.75, ease: "sine.in" }, 0.2)
      .to(lamps, { x: 0, duration: 0.45, ease: "sine.in" }, 0.2)
      .to(lamps, { y: 0, duration: 0.45, ease: "sine.in" }, 0.3)
      .to(lamps, { z: 0, duration: 0.45, ease: "sine.in" }, 0.4)
      .to(lamps, { w: 0, duration: 0.45, ease: "sine.in" }, 0.5)
      .call(
        () => {
          // In the dark, one floor is swapped for the next.
          dress();
          this.strip();
          this.light(0);
        },
        undefined,
        0.97,
      )
      .to(this, { power: 1, duration: 1.1, ease: "power2.out" }, 1);
    this.strike(scene, 1);
    const poured = this.pour(scene, 1.1);
    scene
      .call(() => this.shoot(open ? wide : whole), undefined, poured - 0.6)
      .to(this, { open, ...parting }, poured - 0.2)
      .call(() => this.light(0.9), undefined, poured + 0.55)
      .call(() => this.sweep(), undefined, poured + 0.9)
      .call(() => this.float(0.8), undefined, poured + 1.3);
  }

  /** Separates or assembles the layers. */
  part(apart: boolean) {
    if (apart === this.apart) return;
    this.apart = apart;
    if (!this.lit) return;
    this.held = this.close = false;
    this.finish();
    const open = apart ? 1 : 0;
    const view = apart ? wide : { ...whole, az: wide.az };
    if (this.calm) {
      this.open = open;
      this.shoot(view);
      return;
    }
    // Opening, the camera makes room first. Closing, the layers settle before it moves in.
    gsap.killTweensOf(this, "open");
    this.scene = gsap
      .timeline({ onUpdate: this.redraw })
      .to(this, { open, ...(apart ? parting : joining) }, apart ? 0.15 : 0)
      .call(() => this.shoot(view), undefined, apart ? 0 : 0.6)
      .call(() => this.float(0.8), undefined, 1);
  }

  hover(part: PartId | null) {
    if (part === this.hovered) return;
    this.hovered = part;
    this.light(0.3);
  }

  /** Brings a running scene to its end state, so a new wish can start from firm ground. */
  private finish() {
    if (!this.scene?.isActive()) return;
    this.scene.kill();
    this.to(this, { power: 1, duration: 0.9 });
    // Not at once, or the top layer would leave the picture before the camera has made room.
    this.to(this, { open: this.apart ? 1 : 0, duration: 2, delay: this.open < 0.5 ? 0.4 : 0 });
    this.to(this.floor.shared.uTubes.value, { x: 1, y: 1, z: 1, w: 1, duration: 0.6 });
    const { system } = this;
    if (!system) return;
    this.floor.dress(system, (target, values) => this.to(target, { ...values, duration: 0.6 }));
    for (const front of this.floor.pours(system).flat()) {
      if (front.value < fronts.set) this.to(front, { value: fronts.done, duration: 0.7, ease: "power2.out", onComplete: () => void (front.value = fronts.set) });
    }
    this.pouring = false;
    this.light(0.6);
  }

  /** Picks one layer out of the rest. */
  private light(duration: number) {
    const parts = Object.values(this.floor.parts);
    const { rows } = systems[this.system ?? "coating"];
    const at = rows.indexOf(this.picked);
    const { shows } = this;
    for (const part of parts) {
      const on = shows && part.id === this.picked;
      const near = shows && !on && part.id === this.hovered;
      const above = shows && rows.indexOf(part.id) < at;
      const lifts = part.setup.lift > 0;
      this.to(part.focus.uDim, { value: !shows ? 1 : on ? 1.07 : near ? 1 : 0.86, duration });
      this.to(part.focus.uGlow, { value: on ? 1 : near ? 0.4 : 0, duration });
      this.to(part, { rise: lifts ? (above ? 0.08 : on ? 0.03 : 0) : 0, grow: on ? 0.018 : 0, duration: duration * 1.3 });
    }
  }

  /** One pass of the laser that levels the concrete on site. */
  private sweep() {
    for (const part of Object.values(this.floor.parts)) {
      const scan = part.focus.uScan;
      gsap.killTweensOf(scan);
      scan.value = laser.off;
    }
    if (this.calm) return;
    const { uScan } = this.floor.parts[this.picked].focus;
    gsap.fromTo(
      uScan,
      { value: laser.from },
      { value: laser.to, duration: 1.5, ease: "sine.inOut", onUpdate: this.redraw, onComplete: () => void (uScan.value = laser.off) },
    );
  }

  /** Sets model, light, camera and focus to the current moment. Without a duration the focus jumps. True while it travels. */
  frame(camera: PerspectiveCamera, aspect: number, seconds = Infinity) {
    const { floor, rig, optics, swing } = this;
    if (seconds < 1) {
      swing.time += seconds * hang.speed;
      swing.reach = MathUtils.damp(swing.reach, rig.floats ? 1 : 0, hang.pace, seconds);
      partIds.forEach((id, i) => (floor.parts[id].hover = Math.sin(swing.time - i * 1.7) * hang[id] * swing.reach));
    }
    floor.arrange(this.open);
    floor.shared.uPower.value = this.power;

    const view = rig.view();
    camera.position.setFromSphericalCoords(view.dist, view.pol, view.az);
    camera.position.x += view.x;
    camera.position.y += view.y;
    camera.position.z += view.z;
    camera.lookAt(view.x, view.y, view.z);
    const light = view.az - LAG * Math.sin(view.az - wide.az);
    floor.shared.uRig.value.set(Math.cos(light), Math.sin(light));

    // A square around the model always fits, as in the still pictures. Seen from above it needs more room.
    const above = MathUtils.smoothstep(wide.pol - view.pol, 0.05, 0.53);
    camera.zoom = Math.min(1, aspect) * (1 - 0.14 * above);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // From afar the lens is set a hand in front of the middle of the layer, up close on its front edge.
    const { sharp } = this;
    const { group, setup, cut } = floor.parts[this.picked];
    const height = group.position.y + setup.tall;
    const front = ahead(view, cut);
    sharp.height = MathUtils.damp(sharp.height, height, iris.pull, seconds);
    sharp.front = MathUtils.damp(sharp.front, front, iris.pull, seconds);
    const near = MathUtils.smoothstep(wide.dist - view.dist, 0.8, 3);
    optics.distance =
      view.dist - (sharp.height - view.y) * Math.cos(view.pol) - MathUtils.lerp(0.3, sharp.front * Math.sin(view.pol) - 0.05, near);
    // As with a real lens, the closer the camera, the shallower the focus.
    optics.aperture = iris.open * (wide.dist / view.dist) ** 1.3;
    return Math.abs(sharp.height - height) + Math.abs(sharp.front - front) * near > 0.004 || swing.reach > 0.01;
  }

  /** The layer under a ray. Solved on the slabs themselves, which costs nothing. */
  hit(ray: Ray): PartId | null {
    let nearest = Infinity;
    let found: PartId | null = null;
    for (const part of Object.values(this.floor.parts)) {
      const distance = reach(ray, part);
      if (distance < nearest) {
        nearest = distance;
        found = part.id;
      }
    }
    return found;
  }

  dispose() {
    this.scene?.kill();
    this.waiting?.kill();
    gsap.killTweensOf([this, this.floor.shared.uTubes.value, ...systemIds.flatMap((id) => this.floor.pours(id).flat())]);
    for (const part of Object.values(this.floor.parts)) {
      gsap.killTweensOf([part, part.setup, ...Object.values(part.focus)]);
      for (const { uniforms } of part.sheets) {
        gsap.killTweensOf([...Object.values(uniforms), uniforms.uBody.value, uniforms.uPeel.value]);
      }
    }
  }
}

/** How far a layer reaches from the middle of the picture towards the camera, in metres. */
function ahead({ az, x, z }: View, cut: number) {
  const dx = Math.sin(az);
  const dz = Math.cos(az);
  const sides = [
    [dx, HALF.x - Math.sign(dx) * x],
    [dz, HALF.z - Math.sign(dz) * z],
    [dx + dz, HALF.x + HALF.z - cut - x - z],
  ] as const;
  // Only a side the line runs towards can stop it. The first two exist on both ends.
  return Math.min(sides[0][1] / Math.abs(dx), sides[1][1] / Math.abs(dz), sides[2][0] > 0 ? sides[2][1] / sides[2][0] : Infinity);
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
