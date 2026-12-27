import { MathUtils, type PerspectiveCamera } from "three";

/** Where the camera stands: turn, angle from straight above and distance, around a point. Radians and metres. */
export interface View {
  az: number;
  pol: number;
  dist: number;
  x: number;
  y: number;
  z: number;
}

/**
 * The camera has a wide lens and stands close, which is what gives the layers their depth. Shots are written down for a
 * lens of 26 degrees, with the distance from which that one would show as much. `CLOSER` is the way from there.
 */
export const LENS = 36;
export const CLOSER = Math.tan(MathUtils.degToRad(13)) / Math.tan(MathUtils.degToRad(LENS / 2));

/** Puts the camera where a view says. */
export function stand(camera: PerspectiveCamera, { az, pol, dist, x, y, z }: View) {
  camera.position.setFromSphericalCoords(dist * CLOSER, pol, az);
  camera.position.x += x;
  camera.position.y += y;
  camera.position.z += z;
  camera.lookAt(x, y, z);
}

/** A hand steers the first two. The camera keeps framing with the others. */
const turning = ["az", "pol"] as const;
const framing = ["dist", "x", "y", "z"] as const;
const axes = [...turning, ...framing] as const;
const TURN = Math.PI * 2;
const POLAR = [Math.PI / 6, Math.PI / 2.1] as const;
const DISTANCE = [4.2, 8.6] as const;

/** Stiffness of the crane, per kind of move. Lower is slower and heavier. */
const paces = { intro: 1.55, shot: 2.5, coast: 4.5, hand: 17 };
export type Pace = keyof typeof paces;

/** How far the camera leans towards the mouse, in radians, and how eagerly. */
const lure = { az: 0.075, pol: 0.032, pace: 2.6 };

/** The slow travel while nobody touches the model: reach in radians, how eagerly it sets in, and how long it lasts in seconds. */
const drift = { reach: 0.32, tilt: 0.022, rate: 0.17, pace: 0.8, lasts: 60 };
/** How eagerly both end before a cut. */
const HASTE = 15;

/**
 * A camera on a crane. Every axis follows its goal on a critically damped spring, so each move
 * starts and ends softly, and a new shot or a finger can take over half way without a jolt.
 */
export class Rig {
  private readonly at: View;
  private readonly goal: View;
  private readonly speed: View = { az: 0, pol: 0, dist: 0, x: 0, y: 0, z: 0 };
  /** Where the shot itself was last, for `carry`. */
  private readonly rail: View;
  /** Stiffness now and where it is heading, for turning and for framing. */
  private readonly turn_ = { pace: paces.shot as number, goal: paces.shot as number };
  private readonly frame_ = { pace: paces.shot as number, goal: paces.shot as number };
  /** The visitor chose the distance. */
  private zoomed = false;
  private sway = 0;
  private swayGoal = 0;
  private swayLeft = 0;
  private clock = 0;
  /** Where the mouse is over the picture, from -1 to 1, and how far the camera has followed. */
  private readonly gaze = { x: 0, y: 0, toX: 0, toY: 0 };
  private resting = false;
  /** -1 to 1 while the section scrolls past. Tips the camera a little. */
  lean = 0;

  /** `range` is how close and how far away a hand may bring the camera. */
  constructor(
    start: View,
    private readonly range: readonly [near: number, far: number] = DISTANCE,
  ) {
    this.at = { ...start };
    this.goal = { ...start };
    this.rail = { ...start };
  }

  /** Travels to a shot, the short way round. */
  shoot(to: Partial<View>, pace: Pace = "shot") {
    Object.assign(this.goal, to);
    if (to.az !== undefined) this.goal.az = to.az + Math.round((this.at.az - to.az) / TURN) * TURN;
    this.zoomed = false;
    ease(this.turn_, pace);
    ease(this.frame_, pace);
  }

  /** The same while a hand turns the model: only distance and target follow, unless the hand zoomed as well. */
  reframe({ dist, x, y, z }: Partial<View>, pace: Pace = "shot") {
    for (const [axis, value] of Object.entries({ dist: this.zoomed ? undefined : dist, x, y, z })) {
      if (value !== undefined) this.goal[axis as (typeof framing)[number]] = value;
    }
    if (!this.zoomed) ease(this.frame_, pace);
  }

  /** Jumps there, as after an edit in a film. */
  cut(to: Partial<View>) {
    this.shoot(to);
    Object.assign(this.at, this.goal);
    Object.assign(this.rail, this.goal);
    for (const axis of axes) this.speed[axis] = 0;
  }

  /** The shot itself moves, as on rails. Whatever a hand or a spring has added to it comes along. */
  carry(to: View) {
    for (const axis of axes) {
      const by = to[axis] - this.rail[axis];
      this.at[axis] += by;
      this.goal[axis] += by;
      this.rail[axis] = to[axis];
    }
  }

  /** Slow travel around the current shot. Reach 0 stops it. */
  float(reach: number) {
    this.swayGoal = reach;
    this.swayLeft = drift.lasts;
  }

  /** Whether that travel is on, or has been let run out. */
  get floats() {
    return this.swayGoal > 0;
  }

  /** The camera leans to where the mouse is. */
  look(x: number, y: number) {
    this.gaze.toX = x;
    this.gaze.toY = y;
  }

  /** How far the camera has followed the mouse sideways, from -1 to 1. */
  get leaning() {
    return this.gaze.x;
  }

  /** Ends the slow travel and the leaning at once, so the camera stands exactly on its shot. */
  rest() {
    this.float(0);
    this.look(0, 0);
    this.resting = true;
  }

  /** A hand takes over from exactly what is on screen. */
  grab() {
    const away = this.drift();
    for (const axis of turning) this.goal[axis] = this.at[axis] += away[axis];
    this.sway = 0;
    this.swayGoal = 0;
    this.turn_.pace = this.turn_.goal = paces.hand;
  }

  turn(az: number, pol: number) {
    this.goal.az += az;
    this.goal.pol = MathUtils.clamp(this.goal.pol + pol, ...POLAR);
  }

  zoom(factor: number) {
    if (!this.zoomed) this.goal.dist = this.at.dist;
    this.zoomed = true;
    this.frame_.pace = this.frame_.goal = paces.hand;
    this.goal.dist = MathUtils.clamp(this.goal.dist * factor, ...this.range);
  }

  /** Lets go. The last movement carries on for a moment. */
  release(fling = 0) {
    this.goal.az += MathUtils.clamp(fling, -1.5, 1.5);
    this.turn_.goal = paces.coast;
    if (this.zoomed) this.frame_.goal = paces.coast;
  }

  /** Straight to every goal, for visitors who prefer reduced motion. */
  settle() {
    this.sway = 0;
    this.cut(this.goal);
  }

  /** Moves on by a frame. True while anything is still travelling. */
  step(seconds: number) {
    let moving = 0;
    for (const [group, spring] of [[turning, this.turn_], [framing, this.frame_]] as const) {
      const pace = (spring.pace = MathUtils.damp(spring.pace, spring.goal, 7, seconds));
      const fade = Math.exp(-pace * seconds);
      for (const axis of group) {
        const away = this.at[axis] - this.goal[axis];
        const push = (this.speed[axis] + pace * away) * seconds;
        this.at[axis] = this.goal[axis] + (away + push) * fade;
        this.speed[axis] = (this.speed[axis] - pace * push) * fade;
        moving = Math.max(moving, Math.abs(away), Math.abs(this.speed[axis]));
      }
    }
    const { gaze, resting } = this;
    gaze.x = MathUtils.damp(gaze.x, gaze.toX, resting ? HASTE : lure.pace, seconds);
    gaze.y = MathUtils.damp(gaze.y, gaze.toY, resting ? HASTE : lure.pace, seconds);
    moving = Math.max(moving, (Math.abs(gaze.x - gaze.toX) + Math.abs(gaze.y - gaze.toY)) * 0.04);
    this.swayLeft -= seconds;
    if (this.swayLeft < 0) this.swayGoal = 0;
    this.sway = MathUtils.damp(this.sway, this.swayGoal, resting ? HASTE : drift.pace, seconds);
    if (this.sway < 1e-3 && this.swayGoal === 0) this.sway = this.clock = 0;
    else this.clock += seconds * drift.rate;
    return moving > 4e-4 || this.sway > 0;
  }

  /** How far the slow travel has carried the camera away from its shot. */
  private drift() {
    const { sway, clock } = this;
    return { az: Math.sin(clock * TURN * 0.25) * drift.reach * sway, pol: Math.sin(clock * TURN * 0.17) * drift.tilt * sway };
  }

  view(): View {
    const { at, lean, gaze } = this;
    const away = this.drift();
    return {
      ...at,
      az: at.az + away.az + gaze.x * lure.az,
      pol: MathUtils.clamp(at.pol + away.pol + lean * 0.075 - gaze.y * lure.pol, POLAR[0], 1.53),
      dist: at.dist * (1 + Math.abs(lean) * 0.035),
    };
  }
}

/** A new pace sets in gradually, but never lets a slow move jerk. */
function ease(spring: { pace: number; goal: number }, pace: Pace) {
  spring.goal = paces[pace];
  spring.pace = Math.min(spring.pace, spring.goal * 1.6);
}

interface Hands {
  /** The first touch, drag, zoom or key press. */
  onGrab: () => void;
  onMove: () => void;
  /** The hand has let go again. */
  onRelease?: () => void;
  /** A press without a drag. Coordinates run from -1 to 1. */
  onTap: (x: number, y: number) => void;
  onHover: (x: number, y: number) => void;
  /** Where the hand is while it turns the model. */
  onDrag?: (x: number, y: number) => void;
  onLeave: () => void;
}

/**
 * Turns the rig by mouse, touch and keyboard. The surface uses `touch-action: pan-y`, so a vertical
 * swipe still scrolls the page, while a sideways drag turns the model and may then tilt it as well.
 * `flip` is for a picture that the page shows mirrored.
 */
export function connectHands(surface: HTMLElement, rig: Rig, hands: Hands, flip = false) {
  const way = flip ? -1 : 1;
  const pointers = new Map<number, { x: number; y: number }>();
  let holding = false;
  let travelled = 0;
  let speed = 0;
  let last = 0;
  let spread = 0;

  const place = (event: PointerEvent) => {
    const box = surface.getBoundingClientRect();
    return [((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2] as const;
  };
  const gap = () => {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const hold = () => {
    if (holding) return;
    holding = true;
    rig.grab();
    hands.onGrab();
  };
  /** For input that has no release: keys and trackpad pinches. */
  const nudge = (move: () => void) => {
    rig.grab();
    hands.onGrab();
    move();
    rig.release();
    hands.onRelease?.();
    hands.onMove();
  };

  const onDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    surface.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      travelled = speed = 0;
      last = event.timeStamp;
    }
    spread = gap();
  };

  const onPointerMove = (event: PointerEvent) => {
    const from = pointers.get(event.pointerId);
    if (!from) {
      if (event.pointerType !== "touch") hands.onHover(...place(event));
      return;
    }
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    travelled += Math.abs(dx) + Math.abs(dy);
    if (travelled < 6) return;
    hold();
    if (pointers.size > 1) {
      const now = gap();
      if (spread > 0 && now > 0) rig.zoom(spread / now);
      spread = now;
    } else {
      // A full turn takes about one and a half widths, whatever the screen size.
      const rate = ((Math.PI * 1.35) / Math.max(320, Math.min(900, surface.clientWidth))) * way;
      rig.turn(-dx * rate, -dy * Math.abs(rate) * 0.75);
      speed = speed * 0.6 - ((dx * rate) / Math.max(1, event.timeStamp - last)) * 0.4;
      last = event.timeStamp;
    }
    hands.onDrag?.(...place(event));
    hands.onMove();
  };

  const onUp = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return;
    spread = gap();
    if (pointers.size > 0) return;
    if (holding) {
      rig.release(event.timeStamp - last < 60 ? speed * 280 : 0);
      hands.onRelease?.();
    } else if (event.type === "pointerup") hands.onTap(...place(event));
    holding = false;
    hands.onMove();
  };

  const step = 0.28;
  const keys: Record<string, () => void> = {
    ArrowLeft: () => rig.turn(step * way, 0),
    ArrowRight: () => rig.turn(-step * way, 0),
    ArrowUp: () => rig.turn(0, step / 2),
    ArrowDown: () => rig.turn(0, -step / 2),
    "+": () => rig.zoom(0.9),
    "=": () => rig.zoom(0.9),
    "-": () => rig.zoom(1.1),
  };
  const onKey = (event: KeyboardEvent) => {
    const move = keys[event.key];
    if (!move || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    nudge(move);
  };
  // Trackpad pinch only. A plain wheel always scrolls the page.
  const onWheel = (event: WheelEvent) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    nudge(() => rig.zoom(Math.exp(event.deltaY * 0.008)));
  };

  const off = new AbortController();
  const { signal } = off;
  surface.addEventListener("pointerdown", onDown, { signal });
  surface.addEventListener("pointermove", onPointerMove, { signal });
  surface.addEventListener("pointerup", onUp, { signal });
  surface.addEventListener("pointercancel", onUp, { signal });
  surface.addEventListener("pointerleave", hands.onLeave, { signal });
  surface.addEventListener("keydown", onKey, { signal });
  surface.addEventListener("wheel", onWheel, { signal, passive: false });
  return () => off.abort();
}
