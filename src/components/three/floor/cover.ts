import { Color, MathUtils, PerspectiveCamera, Scene, type WebGLRenderer } from "three";
import type { SystemId } from "@/lib/floor-systems";
import type { Quality } from "@/lib/three-support";
import type { Film } from "../film";
import { Lens, type Optics } from "../lens";
import { Director } from "./director";
import { Dust } from "./dust";
import type { Floor } from "./model";
import { Rig, type View } from "./rig";
import { systems } from "./systems";

interface Shot {
  view: View;
  /** How far the camera is from what is in focus. */
  sharp: number;
  /** Moves the whole picture right and down, in shares of its size, to leave room for the text. */
  shift: readonly [number, number];
}

interface CoverSet {
  /** Layer that is picked out, counted from the surface down. */
  row: number;
  /** 0 with the layers on each other, 1 with the layers apart. */
  open: number;
  /** Beside the text on wide screens, above it on upright ones. */
  wide: Shot;
  tall: Shot;
}

const covers: Record<SystemId, CoverSet> = {
  coating: {
    row: 1,
    open: 1,
    wide: { view: { az: 0.36, pol: 1.21, dist: 3, x: 0.24, y: 1.14, z: 0.45 }, sharp: 2.4, shift: [0.2, 0.06] },
    tall: { view: { az: 0.36, pol: 1.21, dist: 4.3, x: 0.3, y: 1, z: 0.4 }, sharp: 3.7, shift: [0.03, 0.015] },
  },
  xcoat: {
    row: 1,
    open: 0,
    wide: { view: { az: 0.62, pol: 1.27, dist: 2.8, x: 0.4, y: 0.42, z: 0.35 }, sharp: 2.2, shift: [0.17, 0.02] },
    tall: { view: { az: 0.62, pol: 1.25, dist: 3.7, x: 0.5, y: 0.35, z: 0.4 }, sharp: 2.95, shift: [0, -0.1] },
  },
  polishing: {
    row: 1,
    open: 0.35,
    wide: { view: { az: 0.5, pol: 1.2, dist: 3, x: 0.35, y: 0.62, z: 0.4 }, sharp: 2.4, shift: [0.18, 0.02] },
    tall: { view: { az: 0.45, pol: 1.19, dist: 3.9, x: 0.45, y: 0.52, z: 0.42 }, sharp: 3.2, shift: [0, -0.1] },
  },
  concrete: {
    row: 0,
    open: 0,
    wide: { view: { az: 0.5, pol: 1.22, dist: 2.9, x: 0.45, y: 0.38, z: 0.4 }, sharp: 2.3, shift: [0.17, 0.02] },
    tall: { view: { az: 0.5, pol: 1.2, dist: 3.7, x: 0.5, y: 0.33, z: 0.42 }, sharp: 2.95, shift: [0, -0.1] },
  },
};

/** The still pictures: their size, and `object-position` in PageHero. The live camera crops the same way. */
const frames = {
  wide: { width: 2400, height: 1120, posX: 0.5, posY: 0.45 },
  tall: { width: 1200, height: 1800, posX: 0.5, posY: 0.4 },
};

const settings = {
  low: { taps: 28, reach: 4, dust: 70 },
  high: { taps: 40, reach: 5, dust: 170 },
} satisfies Record<Quality, object>;

/** Same as --color-jet. The corners of the picture fall off into it. */
const PAGE = "#050505";
const APERTURE = 0.02;
/** How far the light falls behind when the camera moves. Reflections glide instead of sticking. */
const LAG = 0.5;
/** One pass of the levelling laser over the picked layer: when it starts and ends, and its path. */
const laser = { start: 1.4, end: 3.6, from: -1.75, to: 1.75, off: -9 };
/** Where scrolling takes the camera: closer, and further over the surface. */
const dive = { dist: 0.84, pol: -0.16, pace: 6 };

/** The opening of a system's own page: the model from the viewer, as close as a hand could hold it. */
export class Cover implements Film {
  readonly weight = 1.7;
  readonly away = 0;
  calm = 0;
  private readonly camera = new PerspectiveCamera(26, 1, 0.3, 40);
  private readonly optics: Optics = { distance: 2, aperture: APERTURE };
  private readonly scene = new Scene();
  private readonly director: Director;
  private readonly rig: Rig;
  private readonly lens: Lens;
  private readonly dust: Dust;
  private readonly set: CoverSet;
  private shot: Shot;
  private time = 0;
  private air = 0;
  private scroll = 0;
  private scrollGoal = 0;

  constructor(
    private readonly gl: WebGLRenderer,
    private readonly floor: Floor,
    private readonly system: SystemId,
    quality: Quality,
  ) {
    const { taps, reach, dust } = settings[quality];
    this.set = covers[system];
    this.shot = this.set.wide;
    this.rig = new Rig(this.shot.view);
    this.lens = new Lens(gl, { page: new Color(PAGE), taps, reach, fall: [0.8, 1.8] });
    this.dust = new Dust(floor.shared, dust);
    // Dresses the model and picks out the layer, all at once.
    this.director = new Director(floor, () => {}, true);
    this.director.show(system, this.set.row);
    floor.arrange(this.set.open);
    this.scene.background = new Color(0, 0, 0);
    this.scene.add(floor.root);
    this.pose();
  }

  resize(upright: boolean, width: number, height: number, ratio: number) {
    const { camera } = this;
    const frame = upright ? frames.tall : frames.wide;
    const shot = upright ? this.set.tall : this.set.wide;
    if (shot !== this.shot) {
      this.shot = shot;
      this.rig.cut(shot.view);
    }
    const scale = Math.max(width / frame.width, height / frame.height);
    const [cropW, cropH] = [width / scale, height / scale];
    camera.aspect = frame.width / frame.height;
    camera.zoom = Math.min(1, camera.aspect);
    camera.setViewOffset(
      frame.width,
      frame.height,
      (frame.width - cropW) * frame.posX - shot.shift[0] * frame.width,
      (frame.height - cropH) * frame.posY - shot.shift[1] * frame.height,
      cropW,
      cropH,
    );
    this.lens.setSize(Math.round(width * ratio), Math.round(height * ratio), Math.min(frame.width, frame.height) * scale * ratio);
    this.pose();
  }

  steer({ x, y, scroll }: { x?: number; y?: number; scroll?: number }) {
    if (x !== undefined && y !== undefined) this.rig.look(x * 2, y * -2);
    if (scroll !== undefined) this.scrollGoal = Math.min(1, scroll);
    if (this.time > 0) this.rig.float(0.45);
  }

  step(seconds: number) {
    if (this.time === 0) this.rig.float(0.45);
    this.time += seconds;
    this.air = MathUtils.damp(this.air, this.calm < 0.6 ? 1 : 0, 0.9, seconds);
    this.scroll = MathUtils.damp(this.scroll, this.scrollGoal, dive.pace, seconds);
    const moving = this.rig.step(seconds) || Math.abs(this.scroll - this.scrollGoal) > 1e-3;
    this.pose();
    return moving;
  }

  private pose() {
    const { camera, floor, optics, shot, time, scroll } = this;
    const view = this.rig.view();
    const dist = view.dist * MathUtils.lerp(1, dive.dist, scroll);
    camera.position.setFromSphericalCoords(dist, view.pol + dive.pol * scroll, view.az);
    camera.position.x += view.x;
    camera.position.y += view.y;
    camera.position.z += view.z;
    camera.lookAt(view.x, view.y, view.z);
    camera.updateMatrixWorld();
    const light = view.az - LAG * Math.sin(view.az - shot.view.az);
    floor.shared.uRig.value.set(Math.cos(light), Math.sin(light));
    optics.distance = dist - shot.view.dist + shot.sharp;

    const { uScan } = floor.parts[systems[this.system].rows[this.set.row] ?? "coating"].focus;
    const pass = MathUtils.smoothstep(time, laser.start, laser.end);
    uScan.value = pass > 0 && pass < 1 ? MathUtils.lerp(laser.from, laser.to, pass) : laser.off;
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
    this.director.dispose();
    this.lens.dispose();
    this.dust.dispose();
    this.scene.clear();
  }
}
