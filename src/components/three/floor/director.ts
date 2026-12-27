import { MathUtils, type PerspectiveCamera, type Ray } from "three";
import type { SystemId } from "@/lib/floor-systems";
import { gsap } from "@/lib/gsap";
import { HALF, type Animate, type Floor, type Part } from "./model";
import { Rig, type View } from "./rig";
import { opening, shots, systems, whole, wide, type PartId } from "./systems";

/** Path of the levelling laser across a layer, and its resting place out of sight. */
const laser = { from: -1.75, to: 1.75, off: -9 };
/** Light left in the studio before the entrance. */
const DUSK = 0.1;
/** How far the lights fall behind when the camera turns. Reflections glide instead of sticking. */
const LAG = 0.34;
/** Depth of field: blur far behind the focus, and how fast the focus travels to another layer. */
const iris = { open: 0.011, pull: 3.2 };
/** Layers part with a soft start and a long settle, and come to rest on each other gently. */
const parting = { duration: 2.1, ease: "power1.out" };
const joining = { duration: 1.1, ease: "sine.inOut" };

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
  private apart = true;
  private hovered: PartId | null = null;
  /** Height that is in focus. */
  private sharp = 0;
  /** False until the entrance has begun, so nothing is picked out in the dark. */
  private lit = true;
  private scene: gsap.core.Timeline | undefined;
  /** A hand is on the camera, so running scenes leave it alone until the next wish. */
  private held = false;

  constructor(
    private readonly floor: Floor,
    private readonly redraw: () => void,
    /** Everything changes at once, without travel. */
    private readonly calm: boolean,
  ) {}

  private get picked(): PartId {
    return systems[this.system ?? "coating"].rows[this.row] ?? "coating";
  }

  private to(target: object, values: gsap.TweenVars) {
    return gsap.to(target, { overwrite: "auto", onUpdate: this.redraw, ...values, ...(this.calm && { duration: 0, delay: 0 }) });
  }

  private shoot(to: Partial<View>, pace?: "intro") {
    if (this.held) return;
    if (this.calm) this.rig.cut(to);
    else this.rig.shoot(to, pace);
    this.redraw();
  }

  private float(reach: number) {
    if (this.held || this.calm) return;
    this.rig.float(reach);
    this.redraw();
  }

  /** Called when a visitor starts turning the model by hand. */
  grab() {
    this.held = true;
  }

  /** Lights down, camera low by the broken corner: how the section waits to be scrolled to. */
  hide() {
    if (this.calm) return;
    this.lit = false;
    this.open = 0;
    this.power = DUSK;
    this.rig.cut(opening);
    this.light(0);
  }

  /** The entrance: lights come up, the camera pulls back, and the layers part. */
  enter() {
    if (this.lit) return this.float(1);
    this.lit = true;
    this.scene = gsap
      .timeline({ onUpdate: this.redraw })
      .to(this, { power: 1, duration: 2.2, ease: "power2.inOut" }, 0)
      .call(() => this.shoot(wide, "intro"), undefined, 0.3)
      .to(this, { open: this.apart ? 1 : 0, ...parting, duration: 2.8 }, 0.9)
      .call(() => this.light(1.1), undefined, 1.7)
      .call(() => this.sweep(), undefined, 2.3)
      .call(() => this.float(1), undefined, 2.6);
  }

  /** Puts a system and one of its layers on show. */
  show(system: SystemId, row: number) {
    const before = this.system;
    const same = row === this.row;
    this.system = system;
    this.row = row;
    if (before === undefined) {
      this.floor.dress(system, (target, values) => Object.assign(target, values));
      this.light(0);
    } else if (before !== system) this.change();
    else if (!same) this.focus();
    this.redraw();
  }

  private focus() {
    if (!this.lit) return;
    this.held = false;
    this.finish();
    this.light(0.8);
    this.sweep();
    this.shoot(this.apart ? shots[this.picked] : whole);
    this.float(0.5);
  }

  /** From one floor to the next: close up, dim, change, and open again. */
  private change() {
    const { system } = this;
    if (!system) return;
    this.held = false;
    this.scene?.kill();
    const dress = (duration: number) => {
      const animate: Animate = (target, values) => this.to(target, { ...values, duration, ease: "power2.inOut" });
      this.floor.dress(system, animate);
    };
    if (this.calm || !this.lit) {
      dress(0);
      this.light(0);
      return;
    }
    const open = this.apart ? 1 : 0;
    this.shoot(this.apart ? { ...wide, dist: 7 } : whole);
    this.scene = gsap
      .timeline({ onUpdate: this.redraw })
      .to(this, { open: 0, ...joining }, 0)
      .to(this, { power: 0.22, duration: 0.8, ease: "sine.in" }, 0.15)
      .call(() => dress(0.8), undefined, 0.8)
      .to(this, { power: 1, duration: 1.5, ease: "power2.out" }, 1.25)
      .to(this, { open, ...parting }, 1.25)
      .call(() => this.shoot(open ? wide : whole), undefined, 1.2)
      .call(() => this.light(0.9), undefined, 1.8)
      .call(() => this.sweep(), undefined, 2.2)
      .call(() => this.float(0.8), undefined, 2.7);
  }

  /** Separates or assembles the layers. */
  part(apart: boolean) {
    if (apart === this.apart) return;
    this.apart = apart;
    if (!this.lit) return;
    this.held = false;
    this.finish();
    const open = apart ? 1 : 0;
    const view = apart ? wide : { ...whole, az: wide.az };
    if (this.calm) {
      this.open = open;
      this.shoot(view);
      return;
    }
    // Opening, the camera makes room first. Closing, the layers settle before it moves in.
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
    this.to(this, { power: 1, open: this.apart ? 1 : 0, duration: 0.9 });
    const { system } = this;
    if (system) this.floor.dress(system, (target, values) => this.to(target, { ...values, duration: 0.6 }));
  }

  /** Picks one layer out of the rest. */
  private light(duration: number) {
    const parts = Object.values(this.floor.parts);
    const { rows } = systems[this.system ?? "coating"];
    const at = rows.indexOf(this.picked);
    for (const part of parts) {
      const on = this.lit && part.id === this.picked;
      const near = this.lit && !on && part.id === this.hovered;
      const above = this.lit && rows.indexOf(part.id) < at;
      const lifts = part.setup.lift > 0;
      this.to(part.focus.uDim, { value: !this.lit ? 1 : on ? 1.07 : near ? 0.98 : 0.8, duration });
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
    const { floor, rig, optics } = this;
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

    const { group, setup } = floor.parts[this.picked];
    const goal = group.position.y + setup.tall;
    this.sharp = MathUtils.damp(this.sharp, goal, iris.pull, seconds);
    // Along the line of sight, a hand in front of the middle of the layer.
    optics.distance = view.dist - (this.sharp - view.y) * Math.cos(view.pol) - 0.3;
    return Math.abs(this.sharp - goal) > 0.004;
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
    gsap.killTweensOf(this);
    for (const part of Object.values(this.floor.parts)) {
      gsap.killTweensOf([part, part.setup, ...Object.values(part.focus)]);
      for (const { uniforms } of part.sheets) {
        gsap.killTweensOf([...Object.values(uniforms), uniforms.uBody.value, uniforms.uPeel.value]);
      }
    }
  }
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
