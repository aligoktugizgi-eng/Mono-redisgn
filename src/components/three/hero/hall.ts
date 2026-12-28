import {
  Color,
  Group,
  HalfFloatType,
  InstancedMesh,
  LinearMipmapLinearFilter,
  MathUtils,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  WebGLRenderTarget,
  type BufferGeometry,
  type Object3D,
  type ShaderMaterial,
  type WebGLRenderer,
  type Texture,
} from "three";
import type { Quality } from "@/lib/three-support";
import type { Film } from "../film";
import { compilePass, Lens, paint, type Optics } from "../lens";
import { applyFraming, cameraHome, framings } from "./framing";
import {
  createDust,
  createFloorMaterial,
  createHallUniforms,
  createLightMaterial,
  createRackMaterial,
  createSmear,
  dock,
  door,
  lamps,
  type Defines,
} from "./materials";

const settings = {
  low: { mirror: 0.35, dust: 60, taps: 24, reach: 4 },
  high: { mirror: 0.55, dust: 150, taps: 36, reach: 5 },
} satisfies Record<Quality, object>;

/** Same as --color-jet. The corners of the picture fall off into it. */
const PAGE = "#050505";

/** Of the film. The still pictures use it too. */
export const exposure = 2 ** 0.7;

/** Stiffness of the camera, per kind of move. Lower is slower and heavier. */
const paces = { intro: 0.75, pointer: 2.2, scroll: 8 };

/** One stretch of racking, four bays long, in metres. It stands again and again down the aisle, from here on. */
const stretch = { start: 1.5, length: 11.2 };

/** What the hall is made of: the shape of one stretch, the sheet with its baked light, and the concrete of the floor. */
export interface Stock {
  shape: BufferGeometry;
  sheet: Texture;
  ground: Texture;
}

/** The racking is the only thing in its file. */
export function shapeOf(model: Object3D) {
  let found: Mesh | undefined;
  model.traverse((object) => {
    if (object instanceof Mesh) found = object;
  });
  if (!found) throw new Error("The model of the aisle is empty.");
  return found.geometry;
}

/** Racks on both sides. The left one is the mirror image, half a stretch further on, so that nothing faces its twin. */
function rackUp({ shape, sheet }: Stock, shared: ReturnType<typeof createHallUniforms>, defines: Defines) {
  const times = defines.DOCK ? 2 : 7;
  const racks = new InstancedMesh(shape, createRackMaterial(shared, sheet, defines), times * 2);
  for (let i = 0; i < times; i++) {
    const z = stretch.start - i * stretch.length;
    racks.setMatrixAt(i * 2, new Matrix4().makeTranslation(0, 0, z));
    racks.setMatrixAt(i * 2 + 1, new Matrix4().makeScale(-1, 1, 1).setPosition(0, 0, z + stretch.length / 2));
  }
  racks.frustumCulled = false;
  return racks;
}

/** Where scrolling ends: height above the floor, metres travelled, how far the camera looks down, and what is sharp. */
const floorShot = { y: 0.58, travel: 4.2, tilt: 0.74, focus: 1.2 };

/** Follows a goal on a critically damped spring: every move starts and ends softly. */
class Spring {
  private speed = 0;
  goal: number;
  constructor(
    public at: number,
    private readonly pace: number,
  ) {
    this.goal = at;
  }

  step(seconds: number) {
    const away = this.at - this.goal;
    const push = (this.speed + this.pace * away) * seconds;
    const fade = Math.exp(-this.pace * seconds);
    this.at = this.goal + (away + push) * fade;
    this.speed = (this.speed - this.pace * push) * fade;
    return Math.abs(away) + Math.abs(this.speed) > 4e-4;
  }
}

/** The warehouse aisle at the top of the page: its light, its air and the camera in it. */
export class Hall implements Film {
  readonly weight: number = 1;
  readonly camera = new PerspectiveCamera(50, 1, 0.05, 120);
  readonly optics: Optics = { distance: 9, aperture: 0 };
  readonly shared = createHallUniforms();
  protected readonly scene = new Scene();
  private readonly racks: InstancedMesh<BufferGeometry, ShaderMaterial>;
  /** Everything but the racks that the floor mirrors. */
  protected readonly walls = new Group();
  private readonly lights = new Group();
  protected readonly floor: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly dust: Points<ReturnType<typeof createDust>["geometry"], ShaderMaterial>;
  private readonly mirror = new WebGLRenderTarget(4, 4, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
  private readonly smeared = new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false });
  private readonly smear = createSmear(this.mirror.texture);
  private readonly lens: Lens;
  private readonly set;

  protected time = 0;
  calm = 0;
  protected readonly drift = { speed: 1, seconds: 0 };
  protected readonly walk = new Spring(0, paces.intro);
  protected readonly x = new Spring(0, paces.pointer);
  protected readonly y = new Spring(0, paces.pointer);
  protected readonly dive = new Spring(0, paces.scroll);

  constructor(
    private readonly gl: WebGLRenderer,
    stock: Stock,
    quality: Quality,
    /** DOCK: the hall ends at the dock door, see dock.ts. UPKEEP: its floor is being worked on, see upkeep.ts. */
    defines: Defines = {},
  ) {
    this.set = settings[quality];
    const { shared, scene, lights } = this;
    const atDock = Boolean(defines.DOCK);
    this.lens = new Lens(gl, { page: new Color(PAGE), taps: this.set.taps, reach: this.set.reach, fall: [0.62, 1.5] });

    this.racks = rackUp(stock, shared, defines);

    const strip = new PlaneGeometry(lamps.width, lamps.length).rotateX(Math.PI / 2);
    const lamp = createLightMaterial(shared, lamps.light, true, defines);
    for (let i = 0; i < (atDock ? dock.lamps : lamps.count); i++) {
      const mesh = new Mesh(strip, lamp);
      mesh.position.set(0, lamps.height, -(i * lamps.gap + lamps.first));
      lights.add(mesh);
    }
    if (!atDock) {
      const exit = new Mesh(new PlaneGeometry(door.width, door.height), createLightMaterial(shared, door.light, false));
      exit.position.set(0, door.height / 2, -door.distance);
      lights.add(exit);
    }

    // Behind the racks it is dark, but the haze in front still shows.
    const end = atDock ? dock.racks : 105;
    const dark = createLightMaterial(shared, new Color(0.0012, 0.0014, 0.0018), false, defines);
    for (const side of [-1, 1]) {
      const wall = new Mesh(new PlaneGeometry(end + 25, 18).rotateY((-side * Math.PI) / 2), dark);
      wall.position.set(side * 2.62, 9, (25 - end) / 2);
      this.walls.add(wall);
    }
    if (!atDock) {
      const far = new Mesh(new PlaneGeometry(5.3, 15), dark);
      far.position.set(0, 7.5, -door.distance - 0.02);
      this.walls.add(far);
    }

    this.floor = new Mesh(
      new PlaneGeometry(atDock ? 24 : 9, 90).rotateX(-Math.PI / 2).translate(0, 0, -38),
      createFloorMaterial(shared, this.smeared.texture, stock.ground, defines),
    );
    const { geometry, material } = createDust(shared, this.set.dust, defines);
    this.dust = new Points(geometry, material);
    this.dust.frustumCulled = false;

    scene.background = new Color(0, 0, 0);
    scene.add(this.racks, this.walls, lights, this.floor, this.dust);
  }

  resize(upright: boolean, width: number, height: number, ratio: number) {
    applyFraming(this.camera, upright ? framings.tall : framings.wide, width, height);
    const w = Math.round(width * ratio);
    const h = Math.round(height * ratio);
    this.lens.setSize(w, h);
    const { mirror } = this.set;
    this.mirror.setSize(Math.max(8, Math.round(w * mirror)), Math.max(8, Math.round(h * mirror)));
    this.smeared.setSize(Math.max(8, Math.round((w * mirror) / 2)), Math.max(8, Math.round((h * mirror) / 3)));
    this.floor.material.uniforms.uResolution!.value.set(w, h);
    this.pose();
  }

  steer({ x, y, scroll }: { x?: number; y?: number; scroll?: number }) {
    if (x !== undefined) this.x.goal = x;
    if (y !== undefined) this.y.goal = y;
    if (scroll !== undefined) this.dive.goal = scroll;
  }

  step(seconds: number) {
    this.time += seconds;
    this.drift.speed = MathUtils.damp(this.drift.speed, this.calm < 0.8 ? 1 : 0, 1.4, seconds);
    this.drift.seconds += this.drift.speed * seconds;
    if (this.time > 0.2) this.walk.goal = 1;
    const moving = [this.walk, this.x, this.y, this.dive].map((axis) => axis.step(seconds));
    this.pose();
    return moving.some(Boolean);
  }

  get away() {
    return MathUtils.smoothstep(this.dive.at, 0.22, 0.66);
  }

  /** Camera, focus and lights at this moment. */
  protected pose() {
    const { camera, optics, shared, time } = this;
    const walk = this.walk.at;
    const dive = MathUtils.smoothstep(this.dive.at, 0, 0.95);

    // Slowly forward at first. Scrolling then goes on down the aisle, dips and looks down at the floor.
    camera.position.set(
      cameraHome.x + this.x.at * 0.5 * walk,
      MathUtils.lerp(cameraHome.y - this.y.at * 0.24 * walk, floorShot.y, dive),
      cameraHome.z - walk * 1.9 - this.dive.at * floorShot.travel,
    );
    camera.rotation.x = -floorShot.tilt * dive;
    camera.updateMatrixWorld();

    // One levelling pass down the aisle. The lamps rise in its wake.
    const pass = MathUtils.smootherstep(time, 0.3, 5.2);
    shared.uLaser.value.set(MathUtils.lerp(1.2, -16, pass) - this.dive.at * 8, MathUtils.smoothstep(time, 0.3, 1.1) * MathUtils.lerp(1, 0.4, pass));
    shared.uWave.value.x = MathUtils.lerp(8, -86, MathUtils.smootherstep(time, 0.5, 6.5));
    shared.uWave.value.z = 0.5 * MathUtils.smoothstep(time, 0.5, 1.5) * (1 - MathUtils.smoothstep(time, 5, 6.5));
    shared.uTime.value = this.drift.seconds;

    optics.distance = MathUtils.lerp(9, floorShot.focus, dive);
    optics.aperture = MathUtils.lerp(0.0011, 0.0026, dive);
  }

  draw() {
    const { gl, camera, scene, racks, walls, lights, floor, dust, shared, optics, lens, smear } = this;
    const { elements } = camera.projectionMatrix;
    // Where a level ray lands on the picture, from bottom to top.
    smear.uniforms.uHorizon!.value = 0.5 + (elements[5]! * Math.tan(-camera.rotation.x) - elements[9]!) / 2;
    const { height } = lens.shot;
    const focus = dust.material.uniforms.uFocus!.value;
    focus.x = optics.distance;
    focus.w = MathUtils.smoothstep(this.time, 0.8, 4);
    focus.y = optics.aperture * lens.side;
    focus.z = (elements[5]! * height) / 2;

    // The floor works out the lights itself, so its mirror image shows only the racks.
    floor.visible = lights.visible = dust.visible = false;
    racks.scale.y = walls.scale.y = -1;
    shared.uMirrored.value = 1;
    gl.setRenderTarget(this.mirror);
    gl.render(scene, camera);
    paint(gl, smear, this.smeared);

    floor.visible = lights.visible = dust.visible = true;
    racks.scale.y = walls.scale.y = 1;
    shared.uMirrored.value = 0;
    lens.render(scene, camera, optics, this.time);
  }

  async compile() {
    await Promise.all([this.lens.compile(this.scene, this.camera), compilePass(this.gl, this.smear, this.smeared)]);
  }

  dispose() {
    this.mirror.dispose();
    this.smeared.dispose();
    this.smear.dispose();
    this.lens.dispose();
    const materials = new Set<ShaderMaterial>();
    this.scene.traverse((object) => {
      if (!(object instanceof Mesh || object instanceof Points)) return;
      materials.add(object.material);
      // The racking is shared with the next hall, should the visitor come back.
      if (object !== this.racks) object.geometry.dispose();
    });
    this.racks.dispose();
    for (const material of materials) material.dispose();
  }
}
