import { Quaternion, Vector3 } from "three";

export interface SolidShape {
  /** Radius of a ball, half the side of a cube. In metres. */
  half: number;
  round: boolean;
  /** Counted in cubic metres of rubber. */
  mass: number;
  /** Share of its speed it keeps when it bounces off the floor. */
  bounce: number;
  /** Friction, as a share of what presses it down. */
  grip: number;
}

const arm = new Vector3();
const twist = new Quaternion();

/** A ball or a cube: something hard that falls, turns and is pushed. Both turn equally easily around every axis. */
export class Solid {
  readonly at = new Vector3();
  readonly turn = new Quaternion();
  readonly speed = new Vector3();
  readonly spin = new Vector3();
  readonly half: number;
  readonly round: boolean;
  readonly bounce: number;
  readonly grip: number;
  readonly mass: number;
  /** How easily a push moves it, and how easily one turns it. */
  readonly light: number;
  readonly agile: number;
  private readonly was = new Vector3();
  private readonly turned = new Quaternion();

  constructor({ half, round, mass, bounce, grip }: SolidShape) {
    Object.assign(this, { half, round, bounce, grip, mass });
    this.half = half;
    this.round = round;
    this.bounce = bounce;
    this.grip = grip;
    this.mass = mass;
    this.light = 1 / mass;
    this.agile = 1 / (mass * half * half * (round ? 2 / 5 : 2 / 3));
  }

  place(x: number, y: number, z: number, turn?: Quaternion) {
    this.at.set(x, y, z);
    if (turn) this.turn.copy(turn);
    this.speed.set(0, 0, 0);
    this.spin.set(0, 0, 0);
  }

  /** Moves on freely. What stands in its way corrects that afterwards. */
  drift(h: number) {
    const { at, turn, speed, spin, was, turned } = this;
    was.copy(at);
    turned.copy(turn);
    at.addScaledVector(speed, h);
    this.roll(spin, h);
  }

  /** The speed that its places before and after a step amount to. */
  settle(h: number) {
    this.speed.subVectors(this.at, this.was).divideScalar(h);
    twist.copy(this.turn).multiply(this.turned.conjugate());
    const way = (twist.w < 0 ? -2 : 2) / h;
    this.spin.set(twist.x * way, twist.y * way, twist.z * way);
  }

  /** How far a push along `way`, at the end of `lever`, would move that place. */
  yields(lever: Vector3, way: Vector3) {
    return this.light + this.agile * arm.crossVectors(lever, way).lengthSq();
  }

  /** Pushes its place by hand: `push` times how easily it moves. */
  shift(lever: Vector3, way: Vector3, push: number) {
    this.at.addScaledVector(way, push * this.light);
    this.roll(arm.crossVectors(lever, way), push * this.agile);
  }

  /** The same for its speed. */
  kick(lever: Vector3, way: Vector3, push: number) {
    this.speed.addScaledVector(way, push * this.light);
    this.spin.addScaledVector(arm.crossVectors(lever, way), push * this.agile);
  }

  /** Speed of a place on it. */
  speedAt(lever: Vector3, to: Vector3) {
    return to.crossVectors(this.spin, lever).add(this.speed);
  }

  /** How far a place on it has come in this step. */
  travelAt(lever: Vector3, to: Vector3) {
    // Where that place was before the step.
    to.copy(lever).applyQuaternion(twist.copy(this.turn).conjugate()).applyQuaternion(this.turned).add(this.was);
    return to.subVectors(arm.addVectors(this.at, lever), to);
  }

  private roll(around: Vector3, by: number) {
    const { turn } = this;
    twist.set(around.x * by * 0.5, around.y * by * 0.5, around.z * by * 0.5, 0).multiply(turn);
    turn.set(turn.x + twist.x, turn.y + twist.y, turn.z + twist.z, turn.w + twist.w).normalize();
  }
}
