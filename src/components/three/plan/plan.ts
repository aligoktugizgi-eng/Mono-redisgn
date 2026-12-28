import {
  BoxGeometry,
  Color,
  DataTexture,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  MathUtils,
  Mesh,
  MirroredRepeatWrapping,
  PerspectiveCamera,
  PlaneGeometry,
  RedFormat,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  Vector4,
  type Texture,
  type WebGLRenderer,
} from "three";
import { around, type FloorPlan, type Plot } from "@/lib/floor-plan";
import type { Category, Project } from "@/lib/projects";
import type { Quality } from "@/lib/three-support";
import type { Film } from "../film";
import { connectHands, Rig } from "../floor/rig";
import { Lens, type Optics } from "../lens";
import { Markings, type Marking } from "./markings";
import { depth, planMaterial, type PlanUniforms } from "./materials";

const settings = {
  /** texels: of the heights seen from above. letters: pixels of the painted markings, on the longer side. */
  low: { taps: 24, reach: 4, anisotropy: 4, texels: 200, letters: 1280 },
  high: { taps: 36, reach: 5, anisotropy: 8, texels: 340, letters: 2048 },
} satisfies Record<Quality, object>;

/** Same as --color-jet. The corners of the picture fall off into it. */
const PAGE = "#050505";
/** Width of the saw-cut joints. Very small floors get narrower ones. */
const JOINT = 0.011;
const FIELD = 26;
/** The shape of the still picture for wide screens. A wider window shows a slice of it, here as there. */
const SHAPE = 1.6;
const tangent = Math.tan(MathUtils.degToRad(FIELD / 2));
/** Side of the cells that tell whether anything higher stands nearby, in metres. */
const CELL = 0.14;

/** Heights and light of a slab: as the others, picked, left out of a choice, and what the mouse adds. */
const moods = {
  level: { top: 0, light: 0.62 },
  picked: { top: 0.13, light: 1.15 },
  left: { top: -0.05, light: 0.13 },
  hover: { top: 0.04, light: 0.5 },
};
/** How eagerly slabs move. Then how much later one a metre further from the middle of the choice sets off, in seconds. */
const motion = { pace: 7.5, delay: 0.16 };
/** Letters on the floor, in metres, and the least that can be read, in pixels of the page. Names follow once the camera has come close. */
const letters = { zone: 0.15, name: 0.12, least: 11, after: 0.55 };
/** The floor is laid along the same line as in the films: seconds it takes, and until the lamps are all on. */
const laying = { from: -4.2, to: 4.2, lasts: 3.1, lamps: 2.6 };

/** From where the whole plan is seen, and a part of it, on wide and on upright screens. Then where the camera comes from. */
const views = {
  wide: { whole: { az: -0.42, pol: 0.93 }, part: { az: -0.2, pol: 0.82 } },
  tall: { whole: { az: -0.24, pol: 0.66 }, part: { az: -0.16, pol: 0.66 } },
  start: -0.78,
};

/** Slabs wait just below the ground. */
const unlaid = -depth.ground - 0.012;

const at = new Vector3();
const ray = { from: new Vector3(), way: new Vector3() };

/** Room that texts take from the picture, as shares of it. */
export interface Margins {
  top: number;
  bottom: number;
  side: number;
  /** Taken from the side where the texts start, on top of that, when the camera is close to a part of the plan. */
  words: number;
}

/**
 * All listed floors as slabs of polished concrete, to scale. A choice lifts its slabs out of the floor, the others sink
 * into the dark, and the camera moves to where the choice lies.
 */
export class Plan implements Film {
  readonly weight = 1.35;
  readonly away = 0;
  calm = 0;
  readonly camera = new PerspectiveCamera(FIELD, 1, 0.5, 60);
  readonly optics: Optics = { distance: 9, aperture: 0.004 };
  readonly rig: Rig;
  /** Called after each frame, for whatever the page shows next to a slab. */
  onFrame?: () => void;
  /** The slab under the mouse, whenever it changes. Then the one that was pressed. */
  onHover?: (slab: number | null) => void;
  onTap?: (slab: number) => void;

  private readonly scene = new Scene();
  private readonly lens: Lens;
  private readonly uniforms: PlanUniforms;
  private readonly state: InstancedBufferAttribute;
  private readonly tops: DataTexture;
  private readonly near: DataTexture;
  private readonly count: number;
  private readonly speed: Float32Array;
  private readonly mood: (keyof typeof moods)[];
  /** Seconds until a slab follows its mood. */
  private readonly wait: Float32Array;
  private readonly next: (keyof typeof moods)[];
  /** The slabs under the mouse. */
  private hovered: ReadonlySet<number> = new Set();
  private frame: Plot | null = null;
  private readonly zones: Markings;
  private readonly names: Markings;
  /** Seconds until the names of the picked projects are painted. */
  private fresh = Infinity;
  private style?: { family: string; rtl: boolean; area: (project: Project) => string };
  private height = 800;
  private margins: Margins = { top: 0.12, bottom: 0.1, side: 0.05, words: 0 };
  private time = 0;
  private entered = false;
  private aspect = 1;
  private hand = { x: 0, y: 0, on: false, glow: 0 };

  constructor(
    private readonly gl: WebGLRenderer,
    { stone, ripple }: { stone: Texture; ripple: Texture },
    private readonly plan: FloorPlan,
    quality: Quality,
    /** Seen from the other side in Arabic, where the plan starts on the right. */
    private readonly side: 1 | -1 = 1,
  ) {
    this.rig = new Rig({ az: views.start * side, pol: views.wide.whole.pol, dist: 12, x: 0, y: 0, z: 0 }, [1.6, 16]);
    const { taps, reach, anisotropy, texels, letters: size } = settings[quality];
    this.zones = new Markings(size, anisotropy);
    this.names = new Markings(size, anisotropy);
    this.lens = new Lens(gl, { page: new Color(PAGE), taps, reach, fall: [0.62, 1.12] });
    stone.colorSpace = SRGBColorSpace;
    stone.wrapS = stone.wrapT = MirroredRepeatWrapping;
    stone.anisotropy = anisotropy;
    ripple.wrapS = ripple.wrapT = RepeatWrapping;

    const { slabs } = plan;
    const count = (this.count = slabs.length);
    const columns = Math.round(texels * Math.min(1, plan.w / plan.d));
    const rows = Math.round(texels * Math.min(1, plan.d / plan.w));
    this.tops = new DataTexture(new Uint8Array(columns * rows), columns, rows, RedFormat);
    this.tops.minFilter = this.tops.magFilter = LinearFilter;
    this.tops.unpackAlignment = 1;

    this.near = new DataTexture(new Uint8Array(Math.ceil(plan.w / CELL) * Math.ceil(plan.d / CELL)), Math.ceil(plan.w / CELL), Math.ceil(plan.d / CELL), RedFormat);
    this.near.unpackAlignment = 1;

    this.uniforms = {
      uRig: { value: new Vector2(1, 0) },
      uPower: { value: 1 },
      uFine: { value: 0 },
      uTubes: { value: new Vector4(1, 1, 1, 1) },
      uHand: { value: new Vector4() },
      uWild: { value: 0 },
      uStone: { value: stone },
      uRipple: { value: ripple },
      uTops: { value: this.tops },
      uNear: { value: this.near },
      uPlan: { value: new Vector2(plan.w, plan.d) },
      uBeam: { value: new Vector2(laying.from, 0) },
      uZones: { value: this.zones.texture },
      uZonesOn: { value: this.zones.on },
      uNames: { value: this.names.texture },
      uNamesOn: { value: this.names.on },
      uPaint: { value: new Vector2() },
    };

    const box = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const geometry = new InstancedBufferGeometry();
    geometry.index = box.index;
    geometry.attributes = { position: box.attributes.position!, normal: box.attributes.normal! };
    geometry.instanceCount = count;
    const places = new Float32Array(count * 4);
    const seeds = new Float32Array(count * 3);
    slabs.forEach(({ x, z, w, d }, i) => {
      const joint = Math.min(JOINT, 0.14 * Math.min(w, d));
      places.set([x, z, w - joint, d - joint], i * 4);
      // Any fixed numbers will do, as long as they differ.
      for (let k = 0; k < 3; k++) seeds[i * 3 + k] = Math.abs(Math.sin((i + 1) * (12.9898 + k * 37.719)) * 43758.5453) % 1;
    });
    geometry.setAttribute("aPlace", new InstancedBufferAttribute(places, 4));
    geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 3));
    this.state = new InstancedBufferAttribute(new Float32Array(count * 2), 2).setUsage(DynamicDrawUsage);
    geometry.setAttribute("aState", this.state);
    const floor = new Mesh(geometry, planMaterial(this.uniforms, true, quality === "low"));
    const ground = new Mesh(new PlaneGeometry(30, 30).rotateX(-Math.PI / 2).translate(0, -depth.ground, 0), planMaterial(this.uniforms, false, quality === "low"));
    floor.frustumCulled = false;
    this.scene.background = new Color(0, 0, 0);
    this.scene.add(floor, ground);

    this.speed = new Float32Array(count);
    this.wait = new Float32Array(count);
    this.mood = Array.from({ length: count }, () => "level");
    this.next = [...this.mood];
    this.set(true);
    if (process.env.NODE_ENV === "development") this.gl.debug.checkShaderErrors = true;
  }

  /** The words that are painted on the floor. */
  letter(kinds: Record<Category, string>, style: NonNullable<Plan["style"]>) {
    const { plan, zones } = this;
    this.style = style;
    zones.paint(
      { x: 0, z: 0, w: plan.w, d: plan.d },
      plan.groups.map((on) => ({ on, text: kinds[on.category] })),
      { ...style, sizes: [letters.zone, 0.05], margin: 0.075 },
    );
    if (this.picked) this.fresh = 0.01;
  }

  /**
   * Pictures still to come that show the finished floor before anything has been laid. They stay behind the still
   * picture: safety.ts looks at the second one, and an empty dark hall would pass for a device that draws nothing.
   */
  private rehearsal = 2;

  /** The whole floor lies and is lit, or none of it is. */
  private set(finished: boolean) {
    this.time = finished ? 60 : 0;
    for (let i = 0; i < this.count; i++) {
      const goal = moods[this.mood[i]!];
      this.state.setXY(i, finished ? goal.top : unlaid, finished ? goal.light : 1);
    }
    this.state.needsUpdate = true;
    this.lay();
    this.measure();
  }

  /** Lays the floor, once the section has come into view. Whoever has already seen it whole finds it finished. */
  enter(finished = false) {
    if (this.entered) return;
    this.entered = true;
    if (finished) {
      this.rig.cut(this.shot());
      this.next.forEach((mood, i) => (this.mood[i] = mood));
    } else this.shoot("intro");
    this.set(finished);
    this.rig.float(0.34);
  }

  /** The projects that stand out, by their number, and the part of the plan to look at. Without any, all lie level. */
  pick(found: ReadonlySet<number> | null, frame: Plot | null) {
    const { plan, mood, next, wait } = this;
    const middle = frame ?? { x: 0, z: 0 };
    plan.slabs.forEach(({ project, x, z }, i) => {
      next[i] = !found ? "level" : found.has(project.n) ? "picked" : "left";
      // It spreads out from the middle of what was picked.
      if (next[i] !== mood[i]) wait[i] = Math.hypot(x - middle.x, z - middle.z) * motion.delay;
    });
    this.frame = frame;
    this.picked = found;
    this.fresh = frame ? letters.after : Infinity;
    if (this.entered) this.shoot("shot");
  }
  private picked: ReadonlySet<number> | null = null;

  /** Lifts slabs a little. */
  hover(slabs: readonly number[]) {
    this.hovered = new Set(slabs);
  }

  /** Paints the names of the picked projects, as far as their slabs have room for letters that can be read. */
  private name() {
    const { plan, picked, frame, style, names } = this;
    if (!picked || !frame || !style) return;
    const { dist } = this.shot();
    const metre = this.height / (2 * Math.tan(MathUtils.degToRad(this.camera.fov / 2)) * dist);
    const least = letters.least / metre;
    const marks: Marking[] = plan.slabs
      .filter(({ project }) => picked.has(project.n))
      .map((on) => ({ on, text: on.project.name, note: style.area(on.project) }));
    names.paint(frame, marks, { ...style, sizes: [Math.max(Math.min(letters.name, 19 / metre), least), least], margin: Math.min(0.045, 9 / metre) });
  }

  /** How much of the picture belongs to the texts over it. */
  leave(margins: Margins) {
    this.margins = margins;
    if (this.entered) this.shoot("shot");
  }

  private shoot(pace: "intro" | "shot") {
    this.rig.shoot(this.shot(), pace);
  }

  private shot() {
    const { frame, plan } = this;
    const { whole, part } = plan.w < plan.d ? views.tall : views.wide;
    // The more of the plan is looked at, the more it is seen as the whole is.
    const near = frame ? MathUtils.clamp((1 - Math.max(frame.w / plan.w, frame.d / plan.d)) * 2.2, 0, 1) : 0;
    const view = { az: MathUtils.lerp(whole.az, part.az, near) * this.side, pol: MathUtils.lerp(whole.pol, part.pol, near) };
    return this.fit(frame ?? { x: 0, z: 0, w: plan.w, d: plan.d }, view, frame ? moods.picked.top : 0, near);
  }

  /** From how far, and at which point, a part of the plan just fills the free part of the picture. */
  private fit({ x, z, w, d }: Plot, { az, pol }: { az: number; pol: number }, raised: number, near: number) {
    const aspect = Math.min(this.aspect, SHAPE);
    // What a wider window cuts off at the top and at the bottom. The whole plan has room for it, a part of it has not.
    const cut = ((1 - aspect / this.aspect) / 2) * near;
    const { side } = this.margins;
    const words = this.margins.words * near;
    const [above, below] = [this.margins.top + cut, this.margins.bottom + cut];
    const probe = new PerspectiveCamera(FIELD, aspect, 0.1, 100);
    const target = { x, y: 0, z };
    const room = { x: 1 - side * 2 - words, y: 1 - above - below };
    let dist = 6;
    for (let round = 0; round < 14; round++) {
      probe.position.setFromSphericalCoords(dist, pol, az);
      probe.position.x += target.x;
      probe.position.z += target.z;
      probe.lookAt(target.x, 0, target.z);
      probe.updateMatrixWorld();
      const [low, high] = [new Vector2(9, 9), new Vector2(-9, -9)];
      for (const cx of [-0.5, 0.5]) {
        for (const cz of [-0.5, 0.5]) {
          for (const y of [0, raised]) {
            at.set(x + cx * w, y, z + cz * d).project(probe);
            low.set(Math.min(low.x, at.x), Math.min(low.y, at.y));
            high.set(Math.max(high.x, at.x), Math.max(high.y, at.y));
          }
        }
      }
      // Off the middle by how much, in steps to the right and up the picture.
      const half = tangent * dist;
      const right = ((low.x + high.x) / 2 - words * this.side) * half * aspect;
      const up = (((low.y + high.y) / 2 - (below - above)) * half) / Math.cos(pol);
      target.x += Math.cos(az) * right - Math.sin(az) * up;
      target.z -= Math.sin(az) * right + Math.cos(az) * up;
      const need = Math.max((high.x - low.x) / 2 / room.x, (high.y - low.y) / 2 / room.y);
      dist = MathUtils.clamp(dist * MathUtils.lerp(1, need, 0.8), 2.6, 24);
    }
    return { az, pol, dist, ...target };
  }

  resize(_upright: boolean, width: number, height: number, ratio: number) {
    this.aspect = width / height;
    this.height = height;
    this.camera.aspect = this.aspect;
    this.camera.fov = 2 * MathUtils.radToDeg(Math.atan(tangent * Math.min(1, SHAPE / this.aspect)));
    this.camera.updateProjectionMatrix();
    this.lens.setSize(Math.round(width * ratio), Math.round(height * ratio));
    if (this.entered) this.shoot("shot");
    this.pose();
  }

  steer({ x, y }: { x?: number; y?: number; scroll?: number }) {
    if (x !== undefined && y !== undefined) this.rig.look(x * 1.6, y * 1.6);
  }

  step(seconds: number) {
    const { uniforms, rig } = this;
    if (this.entered) this.time += seconds;
    else if (this.rehearsal >= 0 && this.rehearsal-- === 0) this.set(false);
    const moving = rig.step(seconds);
    const working = this.lay();
    const settling = this.settle(seconds);
    if (settling) this.measure();
    // The lamps come on one after another while the floor is laid.
    const lamps = (i: number) => MathUtils.smoothstep(this.time, 0.35 + i * 0.42, laying.lamps * 0.5 + 0.35 + i * 0.42);
    uniforms.uTubes.value.set(lamps(0), lamps(1), lamps(2), lamps(3));
    uniforms.uPower.value = MathUtils.lerp(0.22, 1, MathUtils.smoothstep(this.time, 0.2, laying.lamps));
    const writing = this.write(seconds);
    this.pose();
    const reaching = this.reach(seconds);
    return moving || working || settling || writing || reaching;
  }

  /** Zones are marked while the whole floor lies level. The names of picked projects take their place. */
  private write(seconds: number) {
    const { value } = this.uniforms.uPaint;
    const { picked, time } = this;
    const zones = picked || time < laying.lasts - 0.4 ? 0 : 1;
    value.x = MathUtils.damp(value.x, zones, zones ? 2.2 : 9, seconds);
    if (this.fresh > 0) {
      value.y = MathUtils.damp(value.y, 0, 11, seconds);
      this.fresh -= seconds;
      if (this.fresh <= 0) {
        value.y = 0;
        this.name();
      }
    } else value.y = MathUtils.damp(value.y, picked ? 1 : 0, 4, seconds);
    return Math.abs(value.x - zones) > 0.005 || (this.fresh > 0 && this.fresh < 9) || (picked !== null && value.y < 0.995);
  }

  /** The laser goes ahead, and behind it one slab after the other comes up. */
  private lay() {
    const share = MathUtils.clamp(this.time / laying.lasts, 0, 1);
    const front = MathUtils.lerp(laying.from, laying.to, MathUtils.smootherstep(share, 0, 1));
    this.uniforms.uBeam.value.set(front, MathUtils.smoothstep(share, 0, 0.12) * (1 - MathUtils.smoothstep(share, 0.86, 1)));
    this.front = share >= 1 ? 99 : front;
    return this.entered && share < 1;
  }
  private front = -99;

  /** Every slab follows its goal on a spring of its own. */
  private settle(seconds: number) {
    const { count, state, speed, mood, next, wait, plan, hovered, front } = this;
    const fade = Math.exp(-motion.pace * seconds);
    const glow = 1 - Math.exp(-5 * seconds);
    let moving = false;
    for (let i = 0; i < count; i++) {
      if (mood[i] !== next[i]) {
        wait[i]! -= seconds;
        if (wait[i]! <= 0) mood[i] = next[i]!;
        moving = true;
      }
      const { x, z, w, d } = plan.slabs[i]!;
      const laid = x * 0.75 + z * 0.6614 < front - 0.12;
      const goal = moods[mood[i]!];
      const over = hovered.has(i) ? moods.hover : null;
      // Large floors rise a little less, so that they do not hide the small ones behind them.
      const top = laid ? goal.top * (goal.top > 0 ? 1 - 0.25 * Math.min(1, w * d * 3) : 1) + (over?.top ?? 0) : unlaid;
      const light = goal.light + (over ? over.light * (goal.light < 1 ? 1.8 : 1) : 0);
      const away = state.getX(i) - top;
      const push = (speed[i]! + motion.pace * away) * seconds;
      const dim = state.getY(i) - light;
      if (Math.abs(away) + Math.abs(speed[i]!) + Math.abs(dim) < 6e-4) continue;
      speed[i] = (speed[i]! - motion.pace * push) * fade;
      state.setXY(i, top + (away + push) * fade, light + dim * (1 - glow));
      moving = true;
    }
    if (moving) state.needsUpdate = true;
    return moving;
  }

  /** Draws the heights as pictures from straight above, for shadows and reflections to look up. */
  private measure() {
    this.chart(this.tops, 0);
    this.chart(this.near, depth.near);
  }

  /** Each slab fills its rectangle, made wider by `margin`. Where some overlap, the highest wins. */
  private chart(texture: DataTexture, margin: number) {
    const { plan, state } = this;
    const { data, width, height } = texture.image as { data: Uint8Array; width: number; height: number };
    data.fill(0);
    const cell = (value: number, whole: number, count: number) => Math.min(Math.max((value / whole + 0.5) * count, 0), count);
    plan.slabs.forEach(({ x, z, w, d }, i) => {
      const value = Math.round(MathUtils.clamp((state.getX(i) + depth.ground) / depth.reach, 0, 1) * 255);
      const edges = [cell(x - w / 2 - margin, plan.w, width), cell(x + w / 2 + margin, plan.w, width), cell(z - d / 2 - margin, plan.d, height), cell(z + d / 2 + margin, plan.d, height)];
      const [left, right, top, bottom] = (margin ? [Math.floor(edges[0]!), Math.ceil(edges[1]!), Math.floor(edges[2]!), Math.ceil(edges[3]!)] : edges.map(Math.round)) as [number, number, number, number];
      for (let row = top; row < Math.max(bottom, top + 1); row++) {
        for (let at = row * width + left; at < row * width + Math.max(right, left + 1); at++) if (data[at]! < value) data[at] = value;
      }
    });
    texture.needsUpdate = true;
  }

  private pose() {
    const { camera, rig, optics, uniforms } = this;
    const view = rig.view();
    camera.position.setFromSphericalCoords(view.dist, view.pol, view.az);
    camera.position.x += view.x;
    camera.position.y += view.y;
    camera.position.z += view.z;
    camera.lookAt(view.x, view.y, view.z);
    camera.updateMatrixWorld();
    // The lights stay a little behind the camera, so they glide over the slabs with every move.
    const light = view.az * 0.55 - rig.leaning * 0.05;
    uniforms.uRig.value.set(Math.cos(light), Math.sin(light));
    optics.distance = view.dist;
    optics.aperture = 0.0052 * (9 / view.dist) ** 0.7;
  }

  /** The small lamp under the mouse. */
  private reach(seconds: number) {
    const { hand, uniforms } = this;
    const wish = hand.on && this.time > 1 ? 1 : 0;
    hand.glow = MathUtils.damp(hand.glow, wish, 5, seconds);
    const { value } = uniforms.uHand;
    value.w = hand.glow < 0.004 ? 0 : hand.glow * 0.5;
    if (!value.w) return false;
    this.aim(hand.x, hand.y);
    const t = -ray.from.y / Math.min(ray.way.y, -1e-3);
    at.copy(ray.from).addScaledVector(ray.way, Math.min(t, 40));
    const [cos, sin] = [uniforms.uRig.value.x, uniforms.uRig.value.y];
    const goal = { x: cos * at.x - sin * at.z - 0.12, z: sin * at.x + cos * at.z + 0.3 };
    const pull = hand.glow < 0.05 ? 1 : 1 - Math.exp(-9 * seconds);
    value.x += (goal.x - value.x) * pull;
    value.z += (goal.z - value.z) * pull;
    value.y = 0.55;
    return Math.abs(hand.glow - wish) > 0.01 || Math.hypot(goal.x - value.x, goal.z - value.z) > 0.01;
  }

  private aim(x: number, y: number) {
    ray.from.setFromMatrixPosition(this.camera.matrixWorld);
    ray.way.set(x, y, 0.5).unproject(this.camera).sub(ray.from).normalize();
  }

  /** The slab under a point of the picture, whose sides run from -1 to 1. The one in front wins. */
  under(x: number, y: number): number | null {
    this.aim(x, y);
    const { from, way } = ray;
    let nearest = Infinity;
    let found: number | null = null;
    this.plan.slabs.forEach(({ x: mx, z: mz, w, d }, i) => {
      let enter = 0;
      let leave = nearest;
      const clip = (start: number, step: number, low: number, high: number) => {
        const [a, b] = [(low - start) / step, (high - start) / step];
        enter = Math.max(enter, Math.min(a, b));
        leave = Math.min(leave, Math.max(a, b));
      };
      clip(from.x, way.x, mx - w / 2, mx + w / 2);
      clip(from.z, way.z, mz - d / 2, mz + d / 2);
      clip(from.y, way.y, -depth.ground, this.state.getX(i));
      if (enter < leave) [nearest, found] = [enter, i];
    });
    return found;
  }

  /** The place just above some slabs in the picture, from 0 to 1 across and down it. */
  above(slabs: readonly number[]): [x: number, y: number] {
    const { x, z, w, d } = around(slabs.map((slab) => this.plan.slabs[slab]!));
    const height = Math.max(...slabs.map((slab) => this.state.getX(slab)));
    let [left, right, top] = [Infinity, -Infinity, Infinity];
    for (const cx of [-0.5, 0.5]) {
      for (const cz of [-0.5, 0.5]) {
        at.set(x + cx * w, height, z + cz * d).project(this.camera);
        [left, right, top] = [Math.min(left, at.x), Math.max(right, at.x), Math.min(top, -at.y)];
      }
    }
    return [(left + right) / 4 + 0.5, top / 2 + 0.5];
  }

  hands(surface: HTMLElement, flip: boolean, wake: () => void) {
    const { rig, hand } = this;
    let over: number | null = null;
    const hover = (slab: number | null) => {
      if (slab === over) return;
      over = slab;
      surface.style.cursor = slab === null ? "" : "pointer";
      this.onHover?.(slab);
    };
    const point = (x: number, y: number) => {
      Object.assign(hand, { x, y, on: true });
      wake();
    };
    // What opens on a press would be hit by the click that the browser sends after it, so that is waited for.
    let pressed: number | null = null;
    const onClick = () => {
      if (pressed !== null) this.onTap?.(pressed);
      pressed = null;
    };
    surface.addEventListener("click", onClick);
    surface.hidden = false;
    const letGo = connectHands(
      surface,
      rig,
      {
        onGrab: () => hover(null),
        onMove: wake,
        onDrag: point,
        onTap: (x, y) => {
          pressed = this.stands ? this.under(x, y) : null;
        },
        onHover: (x, y) => {
          point(x, y);
          if (this.stands) hover(this.under(x, y));
        },
        onLeave: () => {
          hand.on = false;
          hover(null);
          wake();
        },
      },
      flip,
    );
    return () => {
      letGo();
      surface.removeEventListener("click", onClick);
      surface.hidden = true;
    };
  }

  /** The floor has been laid, so there is something to touch. */
  private get stands() {
    return this.entered && this.time > laying.lasts * 0.8;
  }

  draw() {
    this.lens.render(this.scene, this.camera, this.optics, this.time);
    this.onFrame?.();
  }

  compile() {
    return this.lens.compile(this.scene, this.camera);
  }

  dispose() {
    this.lens.dispose();
    this.tops.dispose();
    this.near.dispose();
    this.zones.dispose();
    this.names.dispose();
    this.scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.geometry.dispose();
      object.material.dispose();
    });
    this.scene.clear();
  }
}
