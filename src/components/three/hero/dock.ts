import { CylinderGeometry, MathUtils, Mesh, PlaneGeometry, type Object3D, type Texture, type WebGLRenderer } from "three";
import type { Quality } from "@/lib/three-support";
import { cameraHome } from "./framing";
import { Hall } from "./hall";
import { createBollardMaterial, createGateMaterial, dock } from "./materials";

/** Metres in front of the door: at first, after the walk in, and how much closer scrolling comes. */
const stand = { from: 13.4, to: 11.2, travel: 1.9 };
/** The door: how far up it is at first, when it starts to move and when it arrives, in seconds. */
const lift = { ajar: 0.95, from: 0.5, to: 5 };
/** Only every second lamp is on: daylight takes over. */
const dimmed = 0.5;

/** A motor gets going, runs at one speed and slows down before the end. */
function motor(at: number, ramp = 0.14) {
  const x = MathUtils.clamp(at, 0, 1);
  const top = 1 / (1 - ramp);
  if (x < ramp) return (top * x * x) / (2 * ramp);
  if (x > 1 - ramp) return 1 - (top * (1 - x) ** 2) / (2 * ramp);
  return top * (x - ramp / 2);
}

/** The same hall from its far end: the dock door rolls up, and daylight runs down the floor. */
export class Dock extends Hall {
  override readonly weight = 1.2;

  constructor(gl: WebGLRenderer, model: Object3D, ground: Texture, quality: Quality) {
    super(gl, model, ground, quality, { DOCK: 1, LAMPS: dock.lamps });
    const gate = new Mesh(new PlaneGeometry(24, 14.7), createGateMaterial(this.shared));
    gate.position.set(0, 7.35, -dock.distance);
    const steel = createBollardMaterial(this.shared);
    const post = new CylinderGeometry(0.085, 0.085, 1.1, 24, 1);
    this.walls.add(gate);
    for (const side of [-1, 1]) {
      const bollard = new Mesh(post, steel);
      bollard.position.set(side * (dock.width / 2 + 0.36), 0.55, 0.8 - dock.distance);
      this.walls.add(bollard);
    }
  }

  /** The text stays: this is the page people come to for a phone number. */
  override get away() {
    return 0;
  }

  protected override pose() {
    const { camera, optics, shared, time } = this;
    const walk = this.walk.at;
    const closer = MathUtils.lerp(stand.from, stand.to, walk) - this.dive.at * stand.travel;
    camera.position.set(this.x.at * 0.5 * walk, cameraHome.y - this.y.at * 0.24 * walk, closer - dock.distance);
    camera.updateMatrixWorld();

    const open = MathUtils.lerp(lift.ajar, dock.height, motor((time - lift.from) / (lift.to - lift.from)));
    shared.uGate.value.z = this.floor.material.uniforms.uDoor!.value.y = open;
    shared.uWave.value.y = dimmed;
    shared.uTime.value = this.drift.seconds;

    optics.distance = closer;
    optics.aperture = 0.0018;
  }
}
