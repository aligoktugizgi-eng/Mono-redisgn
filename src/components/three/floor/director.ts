import { MathUtils, Raycaster, Vector2, Vector3, type PerspectiveCamera, type Ray } from "three";
import { systemIds, type SystemId } from "@/lib/floor-systems";
import { gsap } from "@/lib/gsap";
import { aim, Hand } from "./hand";
import { Lift } from "./lift";
import { fronts, HALF, type Floor } from "./model";
import { CLOSER, LENS, Rig, stand, type View } from "./rig";
import { casting, closeups, opening, partIds, stairs, systems, whole, wide, type PartId } from "./systems";

/** Path of the levelling laser across a layer, and its resting place out of sight. */
const laser = { from: -1.75, to: 1.75, off: -9 };
/** Light left in the studio before the entrance. */
const DUSK = 0.1;
/** How far the lights fall behind when the camera turns. Reflections glide instead of sticking. */
const LAG = 0.34;
/** How far the lights swing with the mouse, in radians: their reflections glide over the resin along with it. */
const SWING = 0.3;
/** How close and how far away a hand may bring the camera, and how much one press of a button does. */
const zooming = { range: [2.9, 9.4], step: 0.76 } as const;
/** Zoomed in by hand, the lens focuses on what it finds here: up and down from the middle of the picture. */
const middle = [-0.14, 0, 0.14];
/** Depth of field: blur far behind the focus from the widest view, and how fast the focus travels to another layer. */
const iris = { open: 0.0085, pull: 3.2 };
/** The long lights come on one after the other. */
const tubes = ["x", "y", "z", "w"] as const;
const strike = { duration: 0.7, gap: 0.16, ease: "power2.out" };
/** The floor is built up layer by layer: seconds per layer, and how much later the next one starts. */
const pouring = { duration: 1.35, gap: 0.34, ease: "power1.inOut" };
/** Layers part with a soft start and a long settle, and come to rest on each other gently. */
const parting = { duration: 2.1, ease: "power1.out" };
const joining = { duration: 1.1, ease: "sine.inOut" };

/** Layers that hang apart are never quite still: how far each one rises and sinks in metres, how fast, and how gently it starts and stops. */
const hang = { topcoat: 0.008, coating: 0.006, primer: 0.0045, base: 0.0035, underlay: 0, speed: 0.62, pace: 0.9, stops: 1.7 };
/** After a hand has let go, the slow travel sets in again: seconds until then, and its reach. */
const idle = { after: 2.4, reach: 0.4 };
/** How long the camera travels on around the whole model, and in a close-up, in seconds. Then it comes to rest, and the picture develops further. */
const travelling = { wide: 14, close: 3.6 };

/** A camera position part of the way from one to another. */
const between = (from: View, to: View, share: number): View => {
  const { lerp } = MathUtils;
  return {
    az: lerp(from.az, to.az, share),
    pol: lerp(from.pol, to.pol, share),
    dist: lerp(from.dist, to.dist, share),
    x: lerp(from.x, to.x, share),
    y: lerp(from.y, to.y, share),
    z: lerp(from.z, to.z, share),
  };
};

/**
 * Stages the model: camera, studio light, the gap between layers and the materials all move
 * together on GSAP timelines. The page only says what should be on show.
 */
export class Director {
  readonly rig = new Rig(wide, zooming.range);
  readonly hand: Hand;
  private readonly lift: Lift;
  /** Where the hand is that has lifted a layer, from -1 to 1. */
  private readonly grip = new Vector2();
  private readonly centre = new Vector2();
  private readonly caster = new Raycaster();
  private readonly spot = new Vector3();
  /** What the lens is set to. Sharpness follows the picked layer. */
  readonly optics = { distance: wide.dist * CLOSER, aperture: iris.open };
  /** 0 with the floor assembled, 1 with the layers apart. */
  open = 1;
  power = 1;
  private system: SystemId | undefined;
  private row = 0;
  /** Counts the visitor's picks. The same layer picked again leads back out of its close-up. */
  private picks = 0;
  private close = false;
  /** How far apart the layers are meant to be, from 0 to 1, and whether a hand on the slider has said so. */
  private gap = 1;
  private pulled = false;
  private hovered: PartId | null = null;
  /** What is in focus: a height, and how far towards the camera the layer reaches there. */
  private readonly sharp = { height: 0, front: 0, own: 0, there: wide.dist * CLOSER };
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
  ) {
    this.hand = new Hand(floor);
    this.lift = new Lift(floor);
  }

  /** Whether a layer is picked out: not in the dark, and not while the floor is being poured. */
  get shows() {
    return this.lit && !this.pouring;
  }

  /** Whether the layers count as separated, for the button. */
  get apart() {
    return this.gap >= 0.5;
  }

  /** What the slider shows: where the hand has it, or how far a running scene has come. */
  get shown() {
    return this.pulled ? this.gap : this.open;
  }

  /** The whole model, with as much room as the layers need. */
  private all(): View {
    return between({ ...wide, ...whole }, wide, this.gap);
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
    this.rig.float(reach, this.close ? travelling.close : travelling.wide);
    this.redraw();
  }

  /** Water stands on a sealed surface for as long as that surface is looked at from close by. */
  private wet() {
    const { drops } = this.floor;
    if (this.close && this.picked === "topcoat" && systems[this.system ?? "coating"].sealed) drops.pour(!this.calm);
    else drops.dry(!this.calm);
  }

  /** Called when a visitor starts turning the model by hand. From a close-up the camera makes room for all of it, unless the hand zooms. */
  grab(zooms = false) {
    this.held = true;
    this.waiting?.kill();
    if (!this.close || zooms) return;
    this.close = false;
    this.rig.reframe(this.all());
  }

  /** A hand takes hold of the layer at a place on screen, to lift it. Returns that layer, if there is one to be had. */
  take(x: number, y: number, camera: PerspectiveCamera): PartId | undefined {
    if (!this.shows) return;
    this.caster.setFromCamera(this.grip.set(x, y), camera);
    const id = this.lift.take(this.caster.ray, camera);
    if (id) this.grab(true);
    return id;
  }

  carry(x: number, y: number) {
    this.grip.set(x, y);
  }

  drop() {
    this.lift.drop();
    if (this.calm) this.lift.settle();
    this.letGo();
  }

  /** Brings the camera closer or takes it away. It heads for what lies at a place on screen, or for the front edge of the picked layer. */
  zoom(factor: number, at?: { x: number; y: number; camera: PerspectiveCamera }) {
    const { rig, floor, spot, caster } = this;
    if (at) {
      caster.setFromCamera(this.grip.set(at.x, at.y), at.camera);
      const { part, distance } = aim(floor, caster.ray);
      if (part) return rig.zoom(factor, caster.ray.at(distance, spot));
    }
    const { group, setup, cut } = floor.parts[this.picked];
    const { az } = rig.view();
    const front = ahead({ az, x: 0, z: 0 }, cut) - 0.12;
    rig.zoom(factor, spot.set(Math.sin(az) * front, group.position.y + setup.tall * 0.6, Math.cos(az) * front));
  }

  /** One press of a button: 1 for closer, -1 for further away. */
  press(way: number) {
    if (!this.lit) return;
    this.rig.grab();
    this.grab(true);
    this.zoom(way > 0 ? zooming.step : 1 / zooming.step);
    this.rig.release();
    this.letGo();
    if (this.calm) this.rig.settle();
    this.redraw();
  }

  /** The hand has let go. After a moment the camera drifts again, around where the visitor left it. */
  letGo() {
    this.waiting?.kill();
    if (this.calm) return;
    this.waiting = gsap.delayedCall(idle.after, () => {
      this.rig.float(idle.reach, travelling.wide);
      this.redraw();
    });
  }

  /** Back to the first view, from a close-up or from wherever a hand has turned the model. */
  reset() {
    if (!this.held && !this.close) return;
    this.held = this.close = false;
    this.wet();
    this.waiting?.kill();
    this.shoot(this.all());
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
      .call(() => this.shoot(this.all(), "intro"), undefined, poured - 1)
      .to(this, { open: this.gap, ...parting, duration: 2.6 }, poured - 0.2)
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
    else if (!same) this.light(0.35);
    this.redraw();
  }

  /** Dives to the picked layer, or back out to the whole model. */
  private focus(close: boolean) {
    if (!this.lit) return;
    this.held = false;
    this.close = close;
    this.finish();
    this.wet();
    this.light(0.8);
    if (close) this.sweep();
    this.shoot(close ? this.closeup() : this.all());
    this.float(close ? 0.5 : 0.8);
  }

  private closeup(): View {
    const { setup } = this.floor.parts[this.picked];
    const shot = between(stairs, closeups[this.picked], this.gap);
    return { ...shot, y: shot.y + setup.rest + setup.lift * this.gap + setup.tall / 2 };
  }

  /** From one floor to the next: the layers close, the hall goes dark, and the new floor is poured on the bare slab. */
  private change() {
    const { system, floor } = this;
    if (!system) return;
    this.held = this.close = this.pulled = false;
    this.lift.drop();
    this.wet();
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
    const open = this.gap;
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
      .call(() => this.shoot(this.all()), undefined, poured - 0.6)
      .to(this, { open, ...parting }, poured - 0.2)
      .call(() => this.light(0.9), undefined, poured + 0.55)
      .call(() => this.sweep(), undefined, poured + 0.9)
      .call(() => this.float(0.8), undefined, poured + 1.3);
  }

  /** Separates or assembles the layers. */
  part(apart: boolean) {
    if (apart === this.apart) return;
    const open = (this.gap = apart ? 1 : 0);
    this.pulled = false;
    if (!this.lit) return;
    this.held = this.close = false;
    this.lift.drop();
    this.wet();
    this.finish();
    const view = this.all();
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

  /** A hand on the slider sets how far apart the layers are. The camera makes room for them as they go. */
  pull(gap: number) {
    if (!this.lit) return;
    const { rig } = this;
    const starts = !this.pulled || this.close;
    this.gap = gap;
    this.pulled = true;
    if (starts) {
      // Out of a close-up it returns to the first view. Turned by a hand, it stays where it is.
      if (this.close) this.held = this.close = false;
      this.lift.drop();
      this.wet();
      this.finish();
      gsap.killTweensOf(this, "open");
    }
    this.waiting?.kill();
    const pace = starts ? "shot" : null;
    if (!this.held) rig.shoot(this.all(), pace);
    else if (!rig.zooms) rig.reframe(this.all(), pace);
    this.redraw();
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
    this.to(this, { open: this.gap, duration: 2, delay: this.open < 0.5 ? 0.4 : 0 });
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
      swing.reach = MathUtils.damp(swing.reach, rig.floats ? 1 : 0, rig.floats ? hang.pace : hang.stops, seconds);
      if (!rig.floats && swing.reach < 0.01) swing.reach = 0;
      partIds.forEach((id, i) => (floor.parts[id].hover = Math.sin(swing.time - i * 1.7) * hang[id] * swing.reach));
    }
    // Under a hand on the slider, the layers follow with a little weight.
    if (this.pulled) this.open = Math.abs(this.open - this.gap) < 4e-4 ? this.gap : MathUtils.damp(this.open, this.gap, 15, seconds);
    if (this.lift.holds) {
      this.caster.setFromCamera(this.grip, camera);
      this.lift.carry(this.caster.ray, camera);
    }
    const lifted = this.lift.step(seconds, this.open);
    floor.arrange(this.open);
    floor.shared.uPower.value = this.power;

    const view = rig.view();
    stand(camera, view);
    const light = view.az - LAG * Math.sin(view.az - wide.az) - rig.leaning * SWING;
    floor.shared.uRig.value.set(Math.cos(light), Math.sin(light));

    // A square around the model always fits, as in the still pictures. Seen from above it needs more room.
    const above = MathUtils.smoothstep(1.1 - view.pol, 0.05, 0.53);
    camera.fov = LENS;
    camera.zoom = Math.min(1, aspect) * (1 - 0.14 * above);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const reaching = this.hand.step(camera, light, this.shows ? this.power : 0, seconds);
    const wet = floor.drops.step(seconds);

    // From afar the lens is set a hand in front of the middle of the layer, up close on its front edge.
    const { sharp } = this;
    const { group, setup, cut } = floor.parts[this.picked];
    const height = group.position.y + setup.tall;
    const front = ahead(view, cut);
    sharp.height = MathUtils.damp(sharp.height, height, iris.pull, seconds);
    sharp.front = MathUtils.damp(sharp.front, front, iris.pull, seconds);
    const near = MathUtils.smoothstep(wide.dist - view.dist, 0.8, 3);
    const shot = view.dist * CLOSER - (sharp.height - view.y) * Math.cos(view.pol) - MathUtils.lerp(0.3, sharp.front * Math.sin(view.pol) - 0.05, near);
    // Where a hand has zoomed in, the lens finds its own focus: on the nearest thing around the middle of the picture.
    const own = rig.zooms ? near : 0;
    const there = own > 0 ? this.nearest(camera) : sharp.there;
    sharp.there = sharp.own < 0.01 ? there : MathUtils.damp(sharp.there, there, iris.pull * 1.5, seconds);
    sharp.own = MathUtils.damp(sharp.own, own, iris.pull * 1.5, seconds);
    optics.distance = MathUtils.lerp(shot, sharp.there, sharp.own);
    // As with a real lens, the closer the camera, the shallower the focus. A hand that zooms in wants to inspect, so more stays sharp.
    optics.aperture = iris.open * (wide.dist / view.dist) ** 1.3 * (1 - 0.45 * sharp.own);
    return lifted || reaching || wet || (this.pulled && this.open !== this.gap) || Math.abs(sharp.own - own) > 0.01 || Math.abs(sharp.there - there) * own > 0.004 || Math.abs(sharp.height - height) + Math.abs(sharp.front - front) * near > 0.004 || swing.reach > 0.01;
  }

  /** Distance to the nearest layer around the middle of the picture. With nothing there, the focus stays where it is. */
  private nearest(camera: PerspectiveCamera) {
    const { caster, spot } = this;
    let nearest = Infinity;
    for (const y of middle) {
      caster.setFromCamera(this.centre.set(0, y), camera);
      const { distance } = aim(this.floor, caster.ray);
      // Measured straight ahead, as a lens does.
      if (distance < Infinity) nearest = Math.min(nearest, distance * camera.getWorldDirection(spot).dot(caster.ray.direction));
    }
    return nearest < Infinity ? nearest : this.sharp.there;
  }

  /** The layer under a ray. */
  hit(ray: Ray): PartId | null {
    return aim(this.floor, ray).part?.id ?? null;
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
function ahead({ az, x, z }: Pick<View, "az" | "x" | "z">, cut: number) {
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
