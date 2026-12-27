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

export type Point = Pick<View, "x" | "y" | "z">;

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

/** The slow travel while nobody touches the model: reach in radians, how fast it goes, how eagerly it sets in and stops, and how long it lasts in seconds. */
const drift = { reach: 0.32, tilt: 0.022, rate: 0.17, pace: 0.8, stops: 1.6, lasts: 60 };
/** How eagerly it ends before a cut, and the leaning with it. */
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
  /** Middle of the shot. A hand that zooms in leaves it, and comes back to it on the way out. */
  private middle: Point;
  private readonly turn_ = { pace: paces.shot as number, goal: paces.shot as number };
  private readonly frame_ = { pace: paces.shot as number, goal: paces.shot as number };
  /** The visitor chose the distance. */
  private zoomed = false;
  private sway = 0;
  private swayGoal = 0;
  private swayLeft = 0;
  /** How far along the travel is, and how fast it goes there: 1 in full, 0 at rest. */
  private clock = 0;
  private pulse = 0;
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
    this.middle = { x: start.x, y: start.y, z: start.z };
  }

  /** Travels to a shot, the short way round. Without a pace it keeps the one it has, for a shot that is itself on the move. */
  shoot(to: Partial<View>, pace: Pace | null = "shot") {
    Object.assign(this.goal, to);
    if (to.az !== undefined) this.goal.az = to.az + Math.round((this.at.az - to.az) / TURN) * TURN;
    this.middle = { x: this.goal.x, y: this.goal.y, z: this.goal.z };
    this.zoomed = false;
    if (!pace) return;
    ease(this.turn_, pace);
    ease(this.frame_, pace);
  }

  /** The same while a hand turns the model: only distance and target follow, unless the hand zoomed as well. */
  reframe({ dist, x, y, z }: Partial<View>, pace: Pace | null = "shot") {
    for (const [axis, value] of Object.entries({ dist: this.zoomed ? undefined : dist, x, y, z })) {
      if (value !== undefined) this.goal[axis as (typeof framing)[number]] = value;
    }
    this.middle = { x: this.goal.x, y: this.goal.y, z: this.goal.z };
    if (!this.zoomed && pace) ease(this.frame_, pace);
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

  /** Slow travel around the current shot, for so many seconds. Then the camera comes to rest where it is. Reach 0 takes it back to the shot. */
  float(reach: number, lasts = drift.lasts) {
    this.swayGoal = reach;
    this.swayLeft = lasts;
  }

  /** Whether that travel is on. */
  get floats() {
    return this.swayGoal > 0 && this.swayLeft > 0;
  }

  /** Whether it is slowing down to a rest. */
  get slows() {
    return !this.floats && this.pulse > 0;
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

  /** Closing in, the camera heads for `towards`, which stays where it is on screen. On the way out, the middle of the shot comes back. */
  zoom(factor: number, towards?: Point) {
    const { goal, at, middle } = this;
    if (!this.zoomed) Object.assign(goal, { dist: at.dist }, towards && { x: at.x, y: at.y, z: at.z });
    this.zoomed = true;
    this.frame_.pace = this.frame_.goal = paces.hand;
    const before = goal.dist;
    goal.dist = MathUtils.clamp(before * factor, ...this.range);
    if (!towards) return;
    const by = goal.dist / before;
    for (const axis of ["x", "y", "z"] as const) {
      goal[axis] = by < 1 ? towards[axis] + (goal[axis] - towards[axis]) * by : MathUtils.lerp(middle[axis], goal[axis], Math.max(1 - (by - 1) * 2.4, 0));
    }
  }

  /** Whether a hand has chosen the distance. */
  get zooms() {
    return this.zoomed;
  }

  /** -1 as close as a hand may bring the camera, 1 as far away, 0 in between. */
  get limit() {
    const [near, far] = this.range;
    return this.goal.dist < near * 1.01 ? -1 : this.goal.dist > far * 0.99 ? 1 : 0;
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
    this.pulse = MathUtils.damp(this.pulse, this.floats ? 1 : 0, this.floats ? drift.pace : drift.stops, seconds);
    if (!this.floats && this.pulse < 0.02) this.pulse = 0;
    // At rest it keeps the reach it has got to.
    if (this.pulse > 0 || this.swayGoal === 0) this.sway = MathUtils.damp(this.sway, this.swayGoal, resting ? HASTE : drift.pace, seconds);
    if (this.swayGoal === 0 && this.sway < 1e-3) this.sway = this.clock = this.pulse = 0;
    this.clock += seconds * drift.rate * this.pulse;
    return moving > 4e-4 || this.pulse > 0 || (this.swayGoal === 0 && this.sway > 0);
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
  /** The first touch, drag, zoom or key press. `zooms` if two fingers, a trackpad or a zoom key are at it. */
  onGrab: (zooms: boolean) => void;
  onMove: () => void;
  /** The hand has let go again. */
  onRelease?: () => void;
  /** A press without a drag. Coordinates run from -1 to 1. */
  onTap: (x: number, y: number) => void;
  onHover: (x: number, y: number) => void;
  /** Where the hand is while it turns the model. */
  onDrag?: (x: number, y: number) => void;
  onLeave: () => void;
  /** Zooms by a factor around a place on screen. Without this, around the middle. */
  onZoom?: (factor: number, x: number, y: number) => void;
  /** One press of a zoom key: 1 for closer, -1 for further away. */
  onPress?: (way: number) => void;
  /** The hand rests on a place. Returns whether it has picked something up there. */
  onHold?: (x: number, y: number) => boolean;
  /** Where the hand takes it, and that it lets go. Moving sideways still turns the model. */
  onCarry?: (x: number, y: number) => void;
  onDrop?: () => void;
}

/** How long a hand has to rest before it picks something up, in milliseconds, and how far it may slip meanwhile, in pixels. */
const PATIENCE = 300;
const slip = { mouse: 4, touch: 9 };

/**
 * Turns the rig by mouse, touch and keyboard. The surface uses `touch-action: pan-y`, so a vertical
 * swipe still scrolls the page, while a sideways drag turns the model and may then tilt it as well.
 * `flip` is for a picture that the page shows mirrored.
 */
export function connectHands(surface: HTMLElement, rig: Rig, hands: Hands, flip = false) {
  const way = flip ? -1 : 1;
  const pointers = new Map<number, { x: number; y: number }>();
  let holding = false;
  /** The pointer that has picked something up. */
  let carrying: number | null = null;
  let resting = 0;
  /** Where the hand came down, and whether it has moved on from there. */
  const start = { x: 0, y: 0 };
  let travelled = false;
  let speed = 0;
  let last = 0;
  let spread = 0;

  const spot = (x: number, y: number) => {
    const box = surface.getBoundingClientRect();
    return [((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2] as const;
  };
  const place = (event: MouseEvent) => spot(event.clientX, event.clientY);
  const zoom = (factor: number, x: number, y: number) => {
    if (hands.onZoom) hands.onZoom(factor, ...spot(x, y));
    else rig.zoom(factor);
  };
  /** Picks up what is under a hand that has rested, if there is anything. */
  const pick = (id: number) => {
    const at = pointers.get(id);
    if (!at || holding || !hands.onHold?.(...spot(at.x, at.y))) return;
    carrying = id;
    rig.grab();
    hands.onMove();
  };
  const turn = (dx: number, dy: number, time: number) => {
    // A full turn takes about one and a half widths, whatever the screen size.
    const rate = ((Math.PI * 1.35) / Math.max(320, Math.min(900, surface.clientWidth))) * way;
    rig.turn(-dx * rate, -dy * Math.abs(rate) * 0.75);
    speed = speed * 0.6 - ((dx * rate) / Math.max(1, time - last)) * 0.4;
    last = time;
  };
  const gap = () => {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const hold = () => {
    if (holding) return;
    holding = true;
    rig.grab();
    hands.onGrab(pointers.size > 1);
  };
  /** For input that has no release: keys and trackpad pinches. */
  const nudge = (move: () => void, zooms = false) => {
    rig.grab();
    hands.onGrab(zooms);
    move();
    rig.release();
    hands.onRelease?.();
    hands.onMove();
  };

  const onDown = (event: PointerEvent) => {
    if (event.button !== 0 || carrying !== null) return;
    surface.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    window.clearTimeout(resting);
    if (pointers.size === 1) {
      Object.assign(start, { x: event.clientX, y: event.clientY });
      travelled = false;
      speed = 0;
      last = event.timeStamp;
      if (hands.onHold) resting = window.setTimeout(pick, PATIENCE, event.pointerId);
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
    if (carrying !== null) {
      turn(dx, 0, event.timeStamp);
      hands.onCarry?.(...place(event));
      hands.onMove();
      return;
    }
    if (!travelled) {
      const mouse = event.pointerType === "mouse";
      const across = Math.abs(event.clientX - start.x);
      const along = Math.abs(event.clientY - start.y);
      if (pointers.size === 1 && Math.hypot(across, along) < slip[mouse ? "mouse" : "touch"]) return;
      window.clearTimeout(resting);
      // A finger that sets out up or down scrolls the page.
      if (pointers.size === 1 && !mouse && along > across) return void pointers.delete(event.pointerId);
      travelled = true;
    }
    hold();
    if (pointers.size > 1) {
      const now = gap();
      const [a, b] = [...pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
      if (spread > 0 && now > 0) zoom(spread / now, (a.x + b.x) / 2, (a.y + b.y) / 2);
      spread = now;
    } else turn(dx, dy, event.timeStamp);
    hands.onDrag?.(...place(event));
    hands.onMove();
  };

  const onUp = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return;
    window.clearTimeout(resting);
    const fling = event.timeStamp - last < 60 ? speed * 280 : 0;
    if (event.pointerId === carrying) {
      carrying = null;
      rig.release(fling);
      hands.onDrop?.();
      hands.onMove();
      return;
    }
    spread = gap();
    if (pointers.size > 0) return;
    if (holding) {
      rig.release(fling);
      hands.onRelease?.();
    } else if (event.type === "pointerup") hands.onTap(...place(event));
    holding = false;
    hands.onMove();
  };

  const press = (way: number) => (hands.onPress ? hands.onPress(way) : nudge(() => rig.zoom(way > 0 ? 0.9 : 1.1)));
  const step = 0.28;
  const keys: Record<string, () => void> = {
    ArrowLeft: () => nudge(() => rig.turn(step * way, 0)),
    ArrowRight: () => nudge(() => rig.turn(-step * way, 0)),
    ArrowUp: () => nudge(() => rig.turn(0, step / 2)),
    ArrowDown: () => nudge(() => rig.turn(0, -step / 2)),
    "+": () => press(1),
    "=": () => press(1),
    "-": () => press(-1),
  };
  const onKey = (event: KeyboardEvent) => {
    const move = keys[event.key];
    if (!move || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    move();
  };
  // Trackpad pinch only. A plain wheel always scrolls the page.
  const onWheel = (event: WheelEvent) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    nudge(() => zoom(Math.exp(event.deltaY * 0.008), event.clientX, event.clientY), true);
  };
  // Safari has its own events for that. Its fingers on glass arrive as pointers too, and are counted there.
  let size = 1;
  const onPinch = (event: Event) => {
    const { scale = 1, clientX, clientY } = event as MouseEvent & { scale?: number };
    event.preventDefault();
    if (event.type === "gesturechange" && pointers.size === 0) nudge(() => zoom(size / scale, clientX, clientY), true);
    size = event.type === "gesturestart" ? 1 : scale;
  };
  // Once a finger has picked something up, the page must not scroll along with it, and no menu may open over it.
  const onTouch = (event: TouchEvent) => {
    if (carrying !== null && event.cancelable) event.preventDefault();
  };
  const onMenu = (event: Event) => {
    if (pointers.size > 0) event.preventDefault();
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
  surface.addEventListener("gesturestart", onPinch, { signal, passive: false });
  surface.addEventListener("gesturechange", onPinch, { signal, passive: false });
  if (hands.onHold) {
    surface.addEventListener("touchmove", onTouch, { signal, passive: false });
    surface.addEventListener("contextmenu", onMenu, { signal });
  }
  return () => {
    window.clearTimeout(resting);
    off.abort();
  };
}
