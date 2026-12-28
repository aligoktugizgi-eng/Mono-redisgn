import { MathUtils, type Object3D, type Texture, type WebGLRenderer } from "three";
import type { Quality } from "@/lib/three-support";
import type { Service } from "@/lib/routes";
import { cameraHome } from "./framing";
import { Hall } from "./hall";

/** The floor as it was: how steep its waves are, how worn it is, and whether the work leaves measuring lines on it. */
const states: Record<Service, { waves: number; worn: number; measured: number }> = {
  levelling: { waves: 0.056, worn: 0, measured: 0 },
  testing: { waves: 0, worn: 0, measured: 1 },
  maintenance: { waves: 0.012, worn: 1, measured: 0 },
};

/** Where the work starts and ends along the aisle in metres, between which seconds, and where its light fades in the haze. */
const course = { from: 1.6, to: -76, start: 0.3, end: 5.2, fade: [-46, -28] } as const;
/** Maintenance goes section by section, so the rest of the hall can keep working: metres and seconds for each. */
const section = { length: 2.8, lasts: 0.8, count: 4 };
/** The camera: height, how far it looks down, and what scrolling adds. */
const stand = { y: 1.02, tilt: 0.09, walk: 1.5, travel: 1.8, dip: 0.3, nod: 0.16 };

/** Even steps for the eye: the further away, the longer the strides. */
function sweep(time: number) {
  const { from, to, start, end } = course;
  const stride = 3;
  const left = 1 - MathUtils.clamp((time - start) / (end - start), 0, 1);
  const seen = ((from - to) / (from - to + stride)) * (1 - left ** 1.9);
  return from - (stride * seen) / (1 - seen);
}

/** One section after the other. What lies behind the last one is too far away to tell apart, and follows in one go. */
function bySection(time: number) {
  const { from, to, start } = course;
  const done = (time - start) / section.lasts;
  const whole = MathUtils.clamp(Math.floor(done), 0, section.count);
  const sections = whole + (whole < section.count ? MathUtils.smootherstep(done - whole, 0.05, 0.9) : 0);
  const rest = MathUtils.smootherstep(done, section.count, section.count + 1.9);
  return from - sections * section.length + (to - from + section.count * section.length) * rest;
}

/** The hall's floor being looked after. The reflections of the lamps show how it is doing. */
export class Upkeep extends Hall {
  constructor(
    gl: WebGLRenderer,
    model: Object3D,
    ground: Texture,
    quality: Quality,
    private readonly service: Service,
  ) {
    super(gl, model, ground, quality, { UPKEEP: 1 });
  }

  /** The text stays and leaves with the page. */
  override get away() {
    return 0;
  }

  protected override pose() {
    const { camera, optics, shared, time, service } = this;
    const walk = this.walk.at;
    const dive = this.dive.at;
    camera.position.set(
      this.x.at * 0.5 * walk,
      stand.y - this.y.at * 0.2 * walk - dive * stand.dip,
      cameraHome.z - walk * stand.walk - dive * stand.travel,
    );
    camera.rotation.x = -stand.tilt - dive * stand.nod;
    camera.updateMatrixWorld();

    const { waves, worn, measured } = states[service];
    const at = service === "maintenance" ? bySection(time) : sweep(time);
    this.floor.material.uniforms.uWork!.value.set(at, waves, worn, measured);
    const on = MathUtils.smoothstep(time, 0, course.start) * MathUtils.smoothstep(at, ...course.fade);
    shared.uLaser.value.set(at, 1.3 * on);
    shared.uWave.value.set(-200, 1, 0);
    shared.uTime.value = this.drift.seconds;

    optics.distance = 5;
    optics.aperture = 0.002;
  }
}
