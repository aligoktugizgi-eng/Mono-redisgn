import { Color, MathUtils, PerspectiveCamera, Scene, type WebGLRenderer } from "three";
import type { SystemId } from "@/lib/floor-systems";
import type { Quality } from "@/lib/three-support";
import type { Film } from "../film";
import { Lens, type Optics } from "../lens";
import { Dust } from "./dust";
import { fronts, type Floor } from "./model";
import { connectHands, Rig, type View } from "./rig";
import { systems } from "./systems";

/** A place where the camera comes to rest. */
interface Shot {
  view: View;
  /** How far the camera is from what is in focus. */
  sharp: number;
  /** Moves the whole picture right and down, in shares of its size, to leave room for the text. */
  shift: readonly [number, number];
  /** How far the studio's lights are turned away from the camera. The difference between two shots sends reflections gliding. */
  lamp: number;
}

interface Moment {
  /** Layer that is picked out, counted from the surface down. */
  row?: number;
  /** How many layers lie on the floor by now. */
  laid: number;
  /** 0 with the layers on each other, 1 with the layers apart. */
  open: number;
  /** Strength of the light. */
  power?: number;
  /** Beside the text on wide screens, above it on upright ones. */
  wide: Shot;
  tall: Shot;
}

/** The finished floor close up, as each page opens. */
const covers: Record<SystemId, Moment> = {
  coating: {
    row: 1,
    laid: 4,
    open: 1,
    wide: { view: { az: 0.36, pol: 1.21, dist: 3.3, x: 0.24, y: 1.1, z: 0.45 }, sharp: 2.7, shift: [0.19, 0.02], lamp: 0 },
    tall: { view: { az: 0.36, pol: 1.21, dist: 5.1, x: 0.28, y: 0.98, z: 0.36 }, sharp: 4.45, shift: [0.02, -0.085], lamp: 0 },
  },
  xcoat: {
    row: 1,
    laid: 4,
    open: 0,
    wide: { view: { az: 0.62, pol: 1.27, dist: 3.1, x: 0.4, y: 0.42, z: 0.35 }, sharp: 2.5, shift: [0.18, 0.02], lamp: 0 },
    tall: { view: { az: 0.62, pol: 1.25, dist: 3.7, x: 0.5, y: 0.35, z: 0.4 }, sharp: 2.95, shift: [0, -0.14], lamp: 0 },
  },
  polishing: {
    row: 1,
    laid: 4,
    open: 0.35,
    wide: { view: { az: 0.5, pol: 1.2, dist: 3.2, x: 0.35, y: 0.62, z: 0.4 }, sharp: 2.6, shift: [0.18, 0.02], lamp: 0 },
    tall: { view: { az: 0.45, pol: 1.19, dist: 3.9, x: 0.45, y: 0.52, z: 0.42 }, sharp: 3.2, shift: [0, -0.14], lamp: 0 },
  },
  concrete: {
    row: 0,
    laid: 4,
    open: 0,
    wide: { view: { az: 0.5, pol: 1.22, dist: 3.1, x: 0.45, y: 0.38, z: 0.4 }, sharp: 2.5, shift: [0.18, 0.02], lamp: 0 },
    tall: { view: { az: 0.5, pol: 1.2, dist: 3.7, x: 0.5, y: 0.33, z: 0.42 }, sharp: 2.95, shift: [0, -0.14], lamp: 0 },
  },
};

/** The way up from the ground, one scene for each layer, while the camera walks around the open corner. Then the layers part. */
const steps: readonly Moment[] = [
  {
    row: 3,
    laid: 1,
    open: 0,
    power: 0.68,
    wide: { view: { az: 1.36, pol: 1.33, dist: 3.9, x: 0.2, y: 0.24, z: 0.1 }, sharp: 3.05, shift: [0.18, 0.02], lamp: 0.16 },
    tall: { view: { az: 1.3, pol: 1.3, dist: 5.2, x: 0.2, y: 0.24, z: 0.1 }, sharp: 4.4, shift: [0, -0.15], lamp: 0.16 },
  },
  {
    row: 2,
    laid: 2,
    open: 0,
    wide: { view: { az: 1.08, pol: 1.2, dist: 3.9, x: 0.22, y: 0.36, z: 0.12 }, sharp: 3.2, shift: [0.18, 0.02], lamp: 0 },
    tall: { view: { az: 1.04, pol: 1.17, dist: 5.2, x: 0.22, y: 0.32, z: 0.12 }, sharp: 4.5, shift: [0, -0.15], lamp: 0 },
  },
  {
    row: 1,
    laid: 3,
    open: 0,
    wide: { view: { az: 0.8, pol: 1.2, dist: 3.7, x: 0.42, y: 0.44, z: 0.32 }, sharp: 2.9, shift: [0.2, 0.02], lamp: 0 },
    tall: { view: { az: 0.8, pol: 1.19, dist: 4.5, x: 0.4, y: 0.42, z: 0.3 }, sharp: 3.75, shift: [0, -0.15], lamp: 0 },
  },
  {
    row: 0,
    laid: 4,
    open: 0,
    wide: { view: { az: 0.45, pol: 1.29, dist: 3.7, x: 0.45, y: 0.5, z: 0.32 }, sharp: 2.95, shift: [0.24, 0.02], lamp: 0.12 },
    tall: { view: { az: 0.45, pol: 1.27, dist: 4.3, x: 0.4, y: 0.48, z: 0.32 }, sharp: 3.6, shift: [0, -0.15], lamp: 0.12 },
  },
  {
    laid: 4,
    open: 1,
    wide: { view: { az: 0.62, pol: 1.13, dist: 8, x: 0, y: 0.8, z: 0 }, sharp: 7.7, shift: [0.18, 0.045], lamp: 0 },
    tall: { view: { az: 0.62, pol: 1.13, dist: 9.4, x: 0, y: 0.8, z: 0 }, sharp: 9.1, shift: [0, -0.14], lamp: 0 },
  },
];

/** The still pictures: their size, and `object-position` in PageHero. The live camera crops the same way. */
export const frames = {
  wide: { width: 2400, height: 1400, posX: 0.5, posY: 0.45 },
  tall: { width: 1200, height: 2000, posX: 0.5, posY: 0.4 },
};

const settings = {
  low: { taps: 28, reach: 4, dust: 70 },
  high: { taps: 40, reach: 5, dust: 170 },
} satisfies Record<Quality, object>;

/** Same as --color-jet. The corners of the picture fall off into it. */
const PAGE = "#050505";
/** Blur far behind the focus from the widest view. As with a real lens, it grows as the camera comes closer. */
const iris = { open: 0.011, from: 7.9, growth: 0.65 };
/** How far the light falls behind when the camera moves off its rails. Reflections glide instead of sticking. */
const LAG = 0.5;
/** One pass of the levelling laser over the finished floor: when it starts and ends, and its path. */
const laser = { start: 1.4, end: 3.6, from: -1.75, to: 1.75, off: -9 };
/** How eagerly the film follows the scrolling. */
const PACE = 7;
/** Between two scenes, a layer is laid from here to here. */
const laying = { from: 0.16, to: 0.92 };
/** Scrolling on from the finished floor runs the work backwards, the top layer first. */
const lifting = { from: 0.06, gap: 0.17, lasts: 0.44 };

const smoother = (x: number) => MathUtils.smootherstep(x, 0, 1);
const share = (x: number, from: number, to: number) => MathUtils.clamp((x - from) / (to - from), 0, 1);

/**
 * The film of a system's own page. It opens on the finished floor, runs back to what was there before,
 * and builds the floor up again layer by layer while the page scrolls. Every moment follows from the
 * scroll position alone, so it plays forwards, backwards and from anywhere.
 */
export class Story implements Film {
  readonly weight = 1.7;
  calm = 0;
  private readonly camera = new PerspectiveCamera(26, 1, 0.3, 40);
  private readonly optics: Optics = { distance: 2, aperture: iris.open };
  private readonly scene = new Scene();
  private readonly rig: Rig;
  private readonly lens: Lens;
  private readonly dust: Dust;
  private readonly scenes: readonly Moment[];
  private crop = { width: 1, height: 1, upright: false };
  private time = 0;
  private air = 0;
  /** Where the film is, counted in scenes: the smoothed place, its speed, and where the page has been scrolled to. */
  private at = 0;
  private speed = 0;
  private goal = 0;
  /** A hand has turned the model away from its rails. */
  private held = false;

  constructor(
    private readonly gl: WebGLRenderer,
    private readonly floor: Floor,
    private readonly system: SystemId,
    quality: Quality,
  ) {
    const { taps, reach, dust } = settings[quality];
    this.scenes = [covers[system], ...steps];
    this.rig = new Rig(covers[system].wide.view);
    this.lens = new Lens(gl, { page: new Color(PAGE), taps, reach, fall: [0.8, 1.8] });
    this.dust = new Dust(floor.shared, dust);
    floor.dress(system, (target, values) => Object.assign(target, values));
    this.scene.background = new Color(0, 0, 0);
    this.scene.add(floor.root);
    this.pose();
  }

  get away() {
    return this.at;
  }

  resize(upright: boolean, width: number, height: number, ratio: number) {
    const { camera } = this;
    const frame = upright ? frames.tall : frames.wide;
    const scale = Math.max(width / frame.width, height / frame.height);
    this.crop = { width: width / scale, height: height / scale, upright };
    camera.aspect = frame.width / frame.height;
    camera.zoom = Math.min(1, camera.aspect);
    this.rig.cut(this.shot().view);
    this.lens.setSize(Math.round(width * ratio), Math.round(height * ratio), Math.min(frame.width, frame.height) * scale * ratio);
    this.pose();
  }

  steer({ x, y, scroll }: { x?: number; y?: number; scroll?: number }) {
    if (x !== undefined && y !== undefined) this.rig.look(x * 2, y * -2);
    if (scroll !== undefined) this.goal = MathUtils.clamp(scroll, 0, this.scenes.length - 1);
    if (this.time > 0) this.rig.float(0.45);
  }

  step(seconds: number) {
    if (this.time === 0) {
      this.at = this.goal;
      this.rig.cut(this.shot().view);
      this.rig.float(0.45);
    }
    this.time += seconds;
    this.air = MathUtils.damp(this.air, this.calm < 0.6 ? 1 : 0, 0.9, seconds);
    // A critically damped spring: the film starts and stops as softly as the camera.
    const off = this.at - this.goal;
    const push = (this.speed + PACE * off) * seconds;
    const fade = Math.exp(-PACE * seconds);
    this.at = this.goal + (off + push) * fade;
    this.speed = (this.speed - PACE * push) * fade;
    this.rig.carry(this.shot().view);
    // Scrolling back into the film ends what the hand has begun.
    if (this.held && this.at < this.scenes.length - 1.45) {
      this.held = false;
      this.rig.shoot(this.shot().view);
    }
    const moving = this.rig.step(seconds) || Math.abs(off) + Math.abs(this.speed) > 1e-3;
    this.pose();
    return moving;
  }

  /** In the last scene the whole model can be turned around. */
  hands(surface: HTMLElement, flip: boolean, wake: () => void) {
    surface.hidden = false;
    const letGo = connectHands(
      surface,
      this.rig,
      {
        onGrab: () => {
          this.held = true;
          surface.dataset.touched = "";
          wake();
        },
        onMove: wake,
        onTap: () => {},
        onHover: () => {},
        onLeave: () => {},
      },
      flip,
    );
    return () => {
      letGo();
      surface.hidden = true;
    };
  }

  /** The two scenes around the current moment, and how far it is from one to the other. */
  private between() {
    const index = Math.min(Math.floor(this.at), this.scenes.length - 2);
    return { index, from: this.scenes[index]!, to: this.scenes[index + 1]!, share: this.at - index };
  }

  /** The camera's place on its rails. It rests at every scene. */
  private shot(): Shot {
    const { from, to, share } = this.between();
    const [a, b] = this.crop.upright ? [from.tall, to.tall] : [from.wide, to.wide];
    const t = smoother(share);
    const mix = (x: number, y: number) => x + (y - x) * t;
    return {
      view: {
        az: mix(a.view.az, b.view.az),
        pol: mix(a.view.pol, b.view.pol),
        dist: mix(a.view.dist, b.view.dist),
        x: mix(a.view.x, b.view.x),
        y: mix(a.view.y, b.view.y),
        z: mix(a.view.z, b.view.z),
      },
      sharp: mix(a.sharp, b.sharp),
      shift: [mix(a.shift[0], b.shift[0]), mix(a.shift[1], b.shift[1])],
      lamp: mix(a.lamp, b.lamp),
    };
  }

  /** Lays the floor as far as it has come by now. */
  private lay() {
    const { floor, system } = this;
    const { index, share: t } = this.between();
    floor.pours(system).forEach((pours, row, { length }) => {
      const { from, gap, lasts } = lifting;
      const start = from + (length - 1 - row) * gap;
      // What lies at the bottom was there before.
      const done =
        index === 0 ? (row === 0 ? 1 : 1 - share(t, start, start + lasts)) : index > row ? 1 : index === row ? share(t, laying.from, laying.to) : 0;
      pours.forEach((front, i) => {
        // The pours of one layer follow each other.
        const wait = pours.length > 1 ? (i / (pours.length - 1)) * 0.45 : 0;
        const far = share(done, wait, wait + (pours.length > 1 ? 0.55 : 1));
        front.value = far >= 1 ? fronts.set : MathUtils.lerp(fronts.dry, fronts.done, far);
      });
    });
  }

  /** Picks out the layer the text speaks of. */
  private light() {
    const { floor, scenes, at, time } = this;
    const { rows } = systems[this.system];
    const near = scenes.map(({ row }, i) => (row === undefined ? 0 : 1 - MathUtils.smoothstep(Math.abs(at - i), 0.06, 0.32)));
    const most = Math.max(...near);
    const pass = at < 0.2 ? MathUtils.smoothstep(time, laser.start, laser.end) : 0;
    for (const part of Object.values(floor.parts)) {
      const row = rows.indexOf(part.id);
      const on = Math.max(0, ...near.filter((_, i) => scenes[i]!.row === row));
      const above = near.reduce((sum, share, i) => sum + (row >= 0 && row < (scenes[i]!.row ?? 0) ? share : 0), 0);
      part.focus.uDim.value = 1 - 0.14 * (most - on) + 0.07 * on;
      part.focus.uGlow.value = on;
      part.rise = part.setup.lift > 0 ? 0.08 * above + 0.03 * on : 0;
      part.grow = 0.018 * on;
      const scan = row === scenes[0]!.row && pass > 0 && pass < 1;
      part.focus.uScan.value = scan ? MathUtils.lerp(laser.from, laser.to, pass) : laser.off;
    }
  }

  /** Sets everything to the current moment. */
  private pose() {
    const { camera, floor, optics, crop } = this;
    const { from, to, share: t } = this.between();
    this.lay();
    this.light();
    // Before the work runs backwards, the layers come together.
    floor.arrange(MathUtils.lerp(from.open, to.open, this.at < 1 ? smoother(share(t, 0, 0.6)) : smoother(share(t, 0.1, 1))));

    const shot = this.shot();
    const view = this.rig.view();
    camera.position.setFromSphericalCoords(view.dist, view.pol, view.az);
    camera.position.x += view.x;
    camera.position.y += view.y;
    camera.position.z += view.z;
    camera.lookAt(view.x, view.y, view.z);
    const frame = crop.upright ? frames.tall : frames.wide;
    camera.setViewOffset(
      frame.width,
      frame.height,
      (frame.width - crop.width) * frame.posX - shot.shift[0] * frame.width,
      (frame.height - crop.height) * frame.posY - shot.shift[1] * frame.height,
      crop.width,
      crop.height,
    );
    camera.updateMatrixWorld();
    const light = view.az + shot.lamp - LAG * Math.sin(view.az - shot.view.az);
    floor.shared.uRig.value.set(Math.cos(light), Math.sin(light));
    floor.shared.uPower.value = MathUtils.lerp(from.power ?? 1, to.power ?? 1, smoother(t));
    optics.distance = view.dist - shot.view.dist + shot.sharp;
    optics.aperture = iris.open * (iris.from / view.dist) ** iris.growth;
  }

  draw() {
    const { gl, scene, camera, optics, lens, dust, time, air } = this;
    lens.render(scene, camera, optics, time);
    dust.render(gl, camera, optics, lens.shot.depthTexture, lens.side, time, air);
  }

  async compile() {
    await Promise.all([this.lens.compile(this.scene, this.camera), this.dust.compile(this.gl, this.camera)]);
  }

  dispose() {
    this.lens.dispose();
    this.dust.dispose();
    this.scene.clear();
  }
}
