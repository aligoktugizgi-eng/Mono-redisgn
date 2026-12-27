import { Color, MathUtils, PerspectiveCamera, Scene, type WebGLRenderer } from "three";
import type { SystemId } from "@/lib/floor-systems";
import type { Quality } from "@/lib/three-support";
import type { Film } from "../film";
import { Lens, type Optics } from "../lens";
import { Dust } from "./dust";
import { fronts, type Floor } from "./model";
import { share, type Plot, type Shot, type Work } from "./plots";
import { connectHands, Rig, type View } from "./rig";
import { systems } from "./systems";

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
/** How far the light swings with the mouse, in radians. */
const SWING = 0.2;
/** One pass of the levelling laser over the finished floor: when it starts and ends, and its path. */
const laser = { start: 1.4, end: 3.6, from: -1.75, to: 1.75, off: -9 };
/** Drops fall once the film has come this close to their scene, and dry when it is this far away. In scenes. */
const shower = { near: 0.08, far: 0.3 };
/** How eagerly the film follows the scrolling, and how it goes to its last picture before a cut. */
const paces = { scroll: 7, rest: 15 };

const smoother = (x: number) => MathUtils.smootherstep(x, 0, 1);

/** Plays a film of the floor while the page scrolls. What happens in it is written in plots.ts. */
export class Story implements Film {
  readonly weight = 1.7;
  calm = 0;
  private readonly camera = new PerspectiveCamera(26, 1, 0.3, 40);
  private readonly optics: Optics = { distance: 2, aperture: iris.open };
  private readonly scene = new Scene();
  private readonly rig: Rig;
  private readonly lens: Lens;
  private readonly dust: Dust;
  private crop = { width: 1, height: 1, upright: false };
  private time = 0;
  private air = 0;
  /** Where the film is, counted in scenes: the smoothed place, its speed, and where the page has been scrolled to. */
  private at = 0;
  private speed = 0;
  private goal = 0;
  private resting = false;
  /** What the floor is made up as. */
  private system: SystemId | undefined;
  /** A hand has turned the model away from its rails. */
  private held = false;

  constructor(
    private readonly gl: WebGLRenderer,
    private readonly floor: Floor,
    private readonly plot: Plot,
    quality: Quality,
  ) {
    const { taps, reach, dust } = settings[quality];
    this.rig = new Rig(plot.scenes[0]!.wide.view);
    this.lens = new Lens(gl, { page: new Color(PAGE), taps, reach, fall: [0.8, 1.8] });
    this.dust = new Dust(floor.shared, dust);
    this.scene.background = new Color(0, 0, 0);
    this.scene.add(floor.root);
    this.pose();
  }

  get away() {
    return this.at;
  }

  private get scenes() {
    return this.plot.scenes;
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
    if (this.resting) return;
    if (x !== undefined && y !== undefined) this.rig.look(x * 2, y * -2);
    if (scroll !== undefined) this.goal = MathUtils.clamp(scroll, 0, this.scenes.length - 1);
    if (this.time > 0) this.rig.float(0.45);
  }

  rest(scene: number) {
    this.goal = scene;
    this.rig.rest();
    this.resting = true;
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
    const pace = this.resting ? paces.rest : paces.scroll;
    const off = this.at - this.goal;
    const push = (this.speed + pace * off) * seconds;
    const fade = Math.exp(-pace * seconds);
    this.at = this.goal + (off + push) * fade;
    this.speed = (this.speed - pace * push) * fade;
    this.rig.carry(this.shot().view);
    // Scrolling back into the film ends what the hand has begun.
    if (this.held && this.at < this.scenes.length - 1.45) {
      this.held = false;
      this.rig.shoot(this.shot().view);
    }
    const moving = this.rig.step(seconds) || Math.abs(off) + Math.abs(this.speed) > 1e-3;
    this.wet();
    const falling = this.floor.drops.step(seconds);
    this.pose();
    return moving || falling;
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

  /** The camera's place on its rails. It rests at every scene, and may step aside between two of them. */
  private shot(): Shot {
    const { from, to, share: t } = this.between();
    const [a, b] = this.crop.upright ? [from.tall, to.tall] : [from.wide, to.wide];
    const near = smoother(t);
    const aside = (4 * t * (1 - t)) ** 2;
    const mix = (x: number, y: number) => x + (y - x) * near;
    const go = (axis: keyof View) => mix(a.view[axis], b.view[axis]) + (from.aside?.[axis] ?? 0) * aside;
    return {
      view: { az: go("az"), pol: go("pol"), dist: go("dist"), x: go("x"), y: go("y"), z: go("z") },
      sharp: mix(a.sharp, b.sharp) + (from.aside?.dist ?? 0) * aside,
      shift: [mix(a.shift[0], b.shift[0]), mix(a.shift[1], b.shift[1])],
      lamp: mix(a.lamp, b.lamp),
    };
  }

  /** Lays the floor as far as it has come by now. */
  private lay({ system, laid, open }: Work) {
    const { floor } = this;
    floor.pours(system).forEach((pours, row) => {
      const done = laid[row]!;
      (pours.length > 0 ? pours : [floor.slab]).forEach((front, i) => {
        // The pours of one layer follow each other.
        const wait = pours.length > 1 ? (i / (pours.length - 1)) * 0.45 : 0;
        const far = share(done, wait, wait + (pours.length > 1 ? 0.55 : 1));
        front.value = far >= 1 ? fronts.set : MathUtils.lerp(fronts.dry, fronts.done, far);
      });
    });
    floor.arrange(open);
  }

  /** Where the text speaks of a sealed surface, water shows that nothing soaks into it. */
  private wet() {
    const { at, time, floor } = this;
    const scene = this.scenes[Math.round(at)]!;
    const wet = scene.wet && systems[scene.system].sealed;
    const off = Math.abs(at - Math.round(at));
    // Who opens the film here finds the drops in place, as in the still picture.
    const slowly = time > 0.1;
    if (wet && off < shower.near) floor.drops.pour(slowly);
    else if (!wet || off > shower.far) floor.drops.dry(slowly);
  }

  /** Picks out the layer the text speaks of. */
  private light(system: SystemId) {
    const { floor, scenes, at, time } = this;
    const { rows } = systems[system];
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
    const { index, from, to, share: t } = this.between();
    const work = this.plot.work(from, to, index, t);
    if (work.system !== this.system) floor.dress(work.system, (target, values) => Object.assign(target, values));
    this.system = work.system;
    this.light(work.system);
    this.lay(work);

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
    const light = view.az + shot.lamp - LAG * Math.sin(view.az - shot.view.az) - this.rig.leaning * SWING;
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
