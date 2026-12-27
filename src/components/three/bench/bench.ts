import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DepthTexture,
  FloatType,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Matrix3,
  Matrix4,
  Mesh,
  NearestFilter,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  SphereGeometry,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type ShaderMaterial,
  type Texture,
  type WebGLRenderer,
} from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { SystemId } from "@/lib/floor-systems";
import type { Quality } from "@/lib/three-support";
import type { Film } from "../film";
import type { Shared } from "../floor/materials";
import { connectHands, Rig, type View } from "../floor/rig";
import { systems } from "../floor/systems";
import { compilePass, Lens, paint, type Optics } from "../lens";
import { castMaterial, groundMaterial, lightMaterial, rubberMaterial, steelMaterial, type GroundUniforms, type Look, type Pictures, type Things } from "./materials";
import { POINTS, SLICES } from "./rubber";
import { World, type Thing } from "./world";

const settings = {
  /** mirror: size of the mirror image, as a share of the picture. map: pixels of the light on the floor. ring: corners per slice, along and around. */
  low: { taps: 24, reach: 4, anisotropy: 4, mirror: 0.42, map: 320, blur: 8, ring: [5, 5] },
  high: { taps: 36, reach: 5, anisotropy: 8, mirror: 0.6, map: 576, blur: 14, ring: [9, 8] },
} as const satisfies Record<Quality, object>;

/** Same as --color-jet. The corners of the picture fall off into it. */
const PAGE = "#050505";
/** Blur far behind the focus, as with the floor model. */
const APERTURE = 0.0105;
/** From where the stage is seen, and where the camera comes from. Upright screens stand further back and look down more. */
const views = {
  wide: { az: 0.36, pol: 1.27, dist: 6.9, x: 0, y: 0.58, z: 0 },
  tall: { az: 0.3, pol: 1.16, dist: 9.4, x: 0, y: 0.62, z: 0 },
  start: { az: 0.98, pol: 1.45, y: 0.36 },
} satisfies Record<string, Partial<View>>;
/** How close and how far away a hand may bring the camera. */
const range = [3.4, 10.5] as const;
/** The finish spreads from where something lands: seconds, and metres to the far end of what can be seen. */
const spreading = { lasts: 2.1, far: 7.5 };
/** How high an unseen hand lifts things, how long it takes, and when it lets go, in seconds. */
const showing = { height: { ring: 1.22, ball: 1.15, cube: 0.95 }, lasts: 1.15, holds: 0.22 };
/** The visitor sees what can be done if nobody has touched anything for this long, in seconds. */
const HINT = 2.6;
const HINTER = -1;

interface Holding {
  /** Moves with the hand, upright and facing the camera. */
  plane: Plane;
  /** How low the held place may go. */
  floor: number;
}

const up = new Vector3(0, 1, 0);
const [spot, way] = [new Vector3(), new Vector3()];
const matrix = new Matrix4();

/** Puts things on a polished floor, lets visitors pick them up, and films it. */
export class Bench implements Film {
  readonly world = new World();
  readonly rig: Rig;
  readonly weight = 1.35;
  readonly away = 0;
  calm = 0;
  /** Something was picked up or let go by a visitor. */
  onTouch?: () => void;

  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(26, 1, 0.5, 40);
  private readonly lens: Lens;
  private readonly optics: Optics = { distance: views.wide.dist, aperture: APERTURE };
  private readonly set: (typeof settings)[Quality];
  private readonly shared: Shared = {
    uRig: { value: new Vector2(1, 0) },
    uPower: { value: 1 },
    uTubes: { value: new Vector4(1, 1, 1, 1) },
    uHand: { value: new Vector4() },
    uWild: { value: 0 },
  };
  private readonly things: Things = {
    uCore: { value: Array.from({ length: SLICES }, () => new Vector4()) },
    uMiddle: { value: new Vector4() },
    uBall: { value: new Vector4() },
    uCube: { value: new Vector4() },
    uTurn: { value: new Matrix3() },
    uSpun: { value: new Matrix3() },
    uMap: { value: null },
    uSpan: { value: 2.6 },
    uGround: { value: new Color() },
    uFlip: { value: 1 },
  };
  private readonly own: GroundUniforms;
  private readonly cage = new Float32Array(SLICES * POINTS * 4);
  private readonly cageTexture = new DataTexture(this.cage, SLICES, POINTS, RGBAFormat, FloatType);
  private readonly ring: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly ball: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly cube: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly ground: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly light: ShaderMaterial;
  private readonly map: WebGLRenderTarget;
  private readonly mirror: WebGLRenderTarget;
  private readonly caster = new Raycaster();
  private readonly held = new Map<number, Holding>();

  private time = 0;
  private entered = false;
  /** What happens later in the entrance, by the seconds until then. */
  private later: { after: number; act: () => void }[] = [];
  /** An unseen hand that lifts something, and how far it has come. */
  private show: { thing: Thing; from: Vector3; time: number } | null = null;
  private idle = 0;
  private touched = false;
  private spread = -1;
  private jolt = 0;
  private home: View = views.wide;

  constructor(
    private readonly gl: WebGLRenderer,
    pictures: Pictures,
    quality: Quality,
    system: SystemId,
  ) {
    this.set = settings[quality];
    const { set, shared, things, scene, cageTexture } = this;
    for (const [name, texture] of Object.entries(pictures) as [keyof Pictures, Texture][]) {
      texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.anisotropy = name === "resin" ? 2 : set.anisotropy;
      if (name === "skin" || name === "open") texture.colorSpace = "srgb";
      texture.needsUpdate = true;
    }
    cageTexture.minFilter = cageTexture.magFilter = NearestFilter;

    this.map = new WebGLRenderTarget(set.map, set.map, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, depthBuffer: false });
    this.mirror = new WebGLRenderTarget(4, 4, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
    this.mirror.depthTexture = new DepthTexture(4, 4);
    things.uMap.value = this.map.texture;

    const look = lookOf(system);
    this.own = {
      uLooks: { value: [look, look] },
      uWave: { value: new Vector4(0, 0, -1, 0) },
      uMirror: { value: this.mirror.texture },
      uDeep: { value: this.mirror.depthTexture },
      uFrame: { value: new Vector4(4, 4, this.camera.near, this.camera.far) },
      uZoom: { value: 1 },
      uSpan: things.uSpan,
      uMap: things.uMap,
    };
    const { ball, cube } = this.world;
    this.ring = new Mesh(torus(set.ring[0], set.ring[1]), rubberMaterial(shared, things, pictures, cageTexture));
    this.ball = new Mesh(new SphereGeometry(ball.half, 96, 64), steelMaterial(shared, things, pictures));
    this.cube = new Mesh(block(cube.half), castMaterial(shared, things, pictures));
    this.ground = new Mesh(new PlaneGeometry(34, 34).rotateX(-Math.PI / 2), groundMaterial(shared, things, pictures, this.own, set.blur));
    this.light = lightMaterial(shared, things);
    this.ring.frustumCulled = false;
    this.ground.renderOrder = 1;
    scene.add(this.ring, this.ball, this.cube, this.ground);
    this.dress();

    this.lens = new Lens(gl, { page: new Color(PAGE), taps: set.taps, reach: set.reach });
    this.rig = new Rig({ ...views.wide, ...views.start }, range);
    this.lay();
    this.world.onLand = (thing, x, z, speed) => {
      if (speed > 1.2) this.jolt = Math.max(this.jolt, speed * { ring: 0.0007, ball: 0.0012, cube: 0.0016 }[thing]);
    };
  }

  /** Everything lies where it would come to rest. */
  private lay() {
    const { ring, ball, cube } = this.world;
    cube.place(0.62, cube.half, -0.42, new Quaternion().setFromAxisAngle(up, 0.5));
    ball.place(0.86, ball.half, 0.55, new Quaternion().setFromAxisAngle(way.set(1, 0.2, 0.4).normalize(), 0.9));
    ring.place(matrix.makeRotationY(0.5).setPosition(-0.5, 0.18, 0.06));
    this.world.wake();
    this.sync();
  }

  /** The scene begins: things drop onto the floor one after the other. "late" if it was seen before it was ready, then they lie there already. */
  enter(late: boolean) {
    if (this.entered) return;
    this.entered = true;
    this.rig.shoot(this.home, late ? "shot" : "intro");
    if (late) return;
    const { ring, ball, cube } = this.world;
    const drop = (act: () => void) => () => {
      act();
      this.world.wake();
    };
    // Out of sight, high above the stage, until it is their turn.
    ball.place(0, 40, 0);
    cube.place(0, 60, 0);
    ring.place(matrix.makeTranslation(0, 20, 0));
    this.later = [
      {
        after: 0.1,
        act: drop(() => {
          ring.place(matrix.makeRotationX(1.02).setPosition(-0.5, 2.75, 0.05));
          ring.fling(way.set(0, -1.4, 0), spot.set(-1.1, 0.6, 0.3));
        }),
      },
      {
        after: 0.75,
        act: drop(() => {
          cube.place(0.6, 2.9, -0.4, new Quaternion().setFromAxisAngle(way.set(0.7, 0.3, 0.5).normalize(), 0.7));
          cube.speed.set(0.05, -1.4, 0);
          cube.spin.set(0.9, 0.5, -0.6);
        }),
      },
      {
        after: 1.35,
        act: drop(() => {
          ball.place(1.02, 2.9, 0.55);
          ball.speed.set(-0.25, -1.4, 0.05);
          ball.spin.set(1, 0, 2);
        }),
      },
    ];
  }

  /** An unseen hand picks a thing up, takes it high and lets go. */
  lift(thing: Thing) {
    if (this.world.busy) return;
    const { world, camera } = this;
    const from = new Vector3();
    if (thing === "ring") {
      // Its far side from the middle of the stage, seen from here, so it is pulled long before it leaves the floor.
      way.setFromMatrixColumn(camera.matrixWorld, 0);
      const slice = world.ring.slices.reduce((best, next) => (next.at.dot(way) < best.at.dot(way) ? next : best));
      from.copy(slice.at).addScaledVector(up, slice.radius * 0.7);
    } else from.copy(world[thing].at).addScaledVector(up, world[thing].half * 0.96);
    world.take(HINTER, thing, from);
    this.show = { thing, from, time: 0 };
  }

  /** The floor takes on another finish, spreading from the middle of the stage or from wherever something lies. */
  finish(system: SystemId, at: Vector3 = this.world.ring.middle) {
    const { uLooks, uWave } = this.own;
    uLooks.value = [uLooks.value[1]!, lookOf(system)];
    uWave.value.set(at.x, at.z, 0, 1);
    this.spread = 0;
    this.jolt = Math.max(this.jolt, 0.001);
  }

  private dress() {
    // What the floor gives back to things that stand on it, on average.
    const { body, mineral } = this.own.uLooks.value[1]!;
    this.things.uGround.value = new Color(0.085, 0.083, 0.08).multiplyScalar(mineral).add(body.clone().multiplyScalar(1 - mineral));
  }

  /** Whether the visitor holds something. */
  get holding() {
    return this.held.size > 0;
  }

  private ray(x: number, y: number) {
    this.caster.setFromCamera(new Vector2(x, y), this.camera);
    return this.caster.ray;
  }

  /** What lies under a place on the picture, from -1 to 1. `room` makes everything a little larger, for fingers. */
  under(x: number, y: number, room = 0) {
    return this.world.meet(this.ray(x, y), room);
  }

  grab(hand: number, x: number, y: number, room = 0) {
    const ray = this.ray(x, y);
    const hit = this.world.meet(ray, room);
    if (!hit) return false;
    this.stop();
    const at = ray.at(hit.distance, new Vector3());
    const facing = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 2).setY(0).normalize();
    this.world.take(hand, hit.thing, at);
    this.held.set(hand, { plane: new Plane().setFromNormalAndCoplanarPoint(facing, at), floor: hit.thing === "ring" ? 0.05 : Math.max(at.y - this.world[hit.thing].at.y + this.world[hit.thing].half, 0.04) });
    this.touched = true;
    this.onTouch?.();
    return true;
  }

  /** Follows the hand on an upright plane. Below the floor it goes on along the floor, towards the camera. */
  drag(hand: number, x: number, y: number) {
    const hold = this.held.get(hand);
    if (!hold) return;
    const ray = this.ray(x, y);
    const at = ray.intersectPlane(hold.plane, spot);
    if (!at) return;
    if (at.y < hold.floor && ray.direction.y < 0) ray.at((hold.floor - ray.origin.y) / ray.direction.y, at);
    at.y = Math.min(at.y, 2.3);
    const far = Math.hypot(at.x, at.z);
    const most = this.world.reach + 0.25;
    if (far > most) at.multiply(way.set(most / far, 1, most / far));
    this.world.move(hand, at);
  }

  letGo(hand: number) {
    if (this.held.delete(hand)) this.world.drop(hand);
  }

  /** The unseen hand lets go. */
  private stop() {
    if (this.show) this.world.drop(HINTER);
    this.show = null;
    this.idle = 0;
  }

  hands(surface: HTMLElement, _flip: boolean, wake: () => void) {
    const off = new AbortController();
    const { signal } = off;
    const place = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
      const box = surface.getBoundingClientRect();
      return [((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2] as const;
    };
    /** Fingers cover what they touch, so they may miss it by a little. */
    const room = (touch: boolean) => (touch ? 0.045 : 0.008);
    const mine = (event: PointerEvent) => {
      event.stopImmediatePropagation();
      wake();
    };
    // These come before those of the camera, which never sees a pointer that holds something.
    surface.addEventListener(
      "pointerdown",
      (event) => {
        if (event.button !== 0 || !this.grab(event.pointerId, ...place(event), room(event.pointerType === "touch"))) return;
        surface.setPointerCapture(event.pointerId);
        surface.style.cursor = "grabbing";
        mine(event);
      },
      { signal },
    );
    surface.addEventListener(
      "pointermove",
      (event) => {
        if (this.held.has(event.pointerId)) {
          this.drag(event.pointerId, ...place(event));
          mine(event);
        } else if (event.pointerType !== "touch" && !event.buttons) surface.style.cursor = this.under(...place(event), room(false)) ? "grab" : "";
      },
      { signal },
    );
    for (const type of ["pointerup", "pointercancel"] as const) {
      surface.addEventListener(
        type,
        (event) => {
          if (!this.held.has(event.pointerId)) return;
          this.letGo(event.pointerId);
          surface.style.cursor = "grab";
          mine(event);
        },
        { signal },
      );
    }
    // The page scrolls under a finger, unless it has picked something up.
    surface.addEventListener(
      "touchstart",
      (event) => {
        if (this.holding || [...event.changedTouches].some((touch) => this.under(...place(touch), room(true)))) event.preventDefault();
      },
      { signal, passive: false },
    );
    const letGo = connectHands(surface, this.rig, {
      onGrab: () => this.stop(),
      onMove: wake,
      onTap: () => {},
      onHover: (x, y) => {
        this.rig.look(x, y);
        wake();
      },
      onLeave: () => {
        this.rig.look(0, 0);
        wake();
      },
    });
    return () => {
      off.abort();
      letGo();
    };
  }

  steer() {}

  resize(upright: boolean, width: number, height: number, ratio: number) {
    const { camera, lens, mirror, set, own, world, rig } = this;
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
    lens.setSize(w, h);
    camera.aspect = width / height;
    const [mw, mh] = [Math.max(8, Math.round(w * set.mirror)), Math.max(8, Math.round(h * set.mirror))];
    if (mirror.width !== mw || mirror.height !== mh) mirror.setSize(mw, mh);
    own.uFrame.value.set(w, h, camera.near, camera.far);
    const narrow = MathUtils.clamp((camera.aspect - 0.5) / 0.9, 0, 1);
    this.home = { ...views.wide, ...(upright && views.tall) };
    this.home.dist = Math.max(this.home.dist, upright ? 5.3 / camera.aspect ** 0.75 : 0);
    // Things stay within what the picture shows of the floor.
    world.reach = MathUtils.lerp(1.02, 1.85, narrow);
    this.things.uSpan.value = world.reach + 0.95;
    if (this.entered) rig.reframe(this.home);
    else rig.cut({ ...this.home, ...views.start, dist: this.home.dist * 0.82 });
  }

  async compile() {
    const { gl, scene, camera, mirror, ground, light, map, lens } = this;
    ground.visible = false;
    gl.setRenderTarget(mirror);
    const mirrored = gl.compileAsync(scene, camera);
    ground.visible = true;
    await Promise.all([mirrored, lens.compile(scene, camera), compilePass(gl, light, map)]);
    gl.setRenderTarget(null);
  }

  step(seconds: number) {
    const { rig, world, own } = this;
    this.time += seconds;
    if (this.entered && this.later.length) {
      for (const event of this.later) event.after -= seconds;
      for (const { act } of this.later.filter(({ after }) => after <= 0)) act();
      this.later = this.later.filter(({ after }) => after > 0);
    }
    this.lead(seconds);
    const falling = world.advance(seconds);
    if (this.entered && !this.touched && !this.later.length) {
      this.idle = falling ? 0 : this.idle + seconds;
      if (this.idle > HINT) {
        this.touched = true;
        this.lift("ring");
      }
    }
    if (this.spread >= 0) {
      this.spread += seconds / spreading.lasts;
      own.uWave.value.z = spreading.far * Math.min(this.spread, 1) ** 1.35;
      own.uWave.value.w = 1 - MathUtils.smoothstep(this.spread, 0.5, 1);
      this.dress();
      if (this.spread >= 1) {
        own.uLooks.value = [own.uLooks.value[1]!, own.uLooks.value[1]!];
        own.uWave.value.set(0, 0, -1, 0);
        this.spread = -1;
      }
    }
    this.jolt *= Math.exp(-7.5 * seconds);
    if (this.jolt < 5e-5) this.jolt = 0;
    if (falling) this.sync();
    const travelling = rig.step(seconds);
    this.frame(seconds);
    const waits = this.entered && !this.touched;
    return falling || travelling || this.later.length > 0 || this.spread >= 0 || this.jolt > 0 || waits;
  }

  /** Moves the unseen hand along its way. */
  private lead(seconds: number) {
    const { show, world } = this;
    if (!show) return;
    show.time += seconds;
    const { lasts, holds, height } = showing;
    const share = MathUtils.smootherstep(show.time / lasts, 0, 1);
    // A little towards the middle of the stage, so nothing lands outside.
    const inwards = show.thing === "ring" ? 0.12 : 0.35;
    spot.copy(show.from).multiply(way.set(1 - inwards * share, 1, 1 - inwards * share));
    spot.y += height[show.thing] * share;
    world.move(HINTER, spot);
    if (show.time > lasts + holds) this.stop();
  }

  /** Hands the physics over to the shaders. */
  private sync() {
    const { world, things, cage, cageTexture } = this;
    const { ring, ball, cube } = world;
    let wide = 0;
    ring.slices.forEach(({ at, radius }, i) => {
      things.uCore.value[i]!.set(at.x, at.y, at.z, radius);
      wide = Math.max(wide, at.distanceTo(ring.middle) + radius);
    });
    things.uMiddle.value.set(ring.middle.x, ring.middle.y, ring.middle.z, wide);
    ring.cage(cage);
    cageTexture.needsUpdate = true;
    for (const [mesh, solid, place, axes] of [
      [this.ball, ball, things.uBall, things.uSpun],
      [this.cube, cube, things.uCube, things.uTurn],
    ] as const) {
      mesh.position.copy(solid.at);
      mesh.quaternion.copy(solid.turn);
      place.value.set(solid.at.x, solid.at.y, solid.at.z, solid.half);
      axes.value.setFromMatrix4(matrix.makeRotationFromQuaternion(solid.turn)).transpose();
    }
  }

  private frame(seconds: number) {
    const { rig, camera, shared, optics, own, world } = this;
    const view = rig.view();
    camera.position.setFromSphericalCoords(view.dist, view.pol, view.az);
    camera.position.x += view.x;
    camera.position.y += view.y;
    camera.position.z += view.z;
    camera.lookAt(view.x, view.y, view.z);
    if (this.jolt) camera.position.y += Math.sin(this.time * 74) * this.jolt;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    own.uZoom.value = camera.projectionMatrix.elements[5]! / 2;
    // The lights stand around a turntable. They fall behind a little, so reflections glide.
    const light = view.az - 0.34 * Math.sin(view.az - this.home.az) - rig.leaning * 0.25;
    shared.uRig.value.set(Math.cos(light), Math.sin(light));

    // Sharp is what a hand holds, or the middle of the stage.
    const thing = [...this.held.keys(), HINTER].map((hand) => world.holding(hand)).find(Boolean);
    const at = thing === "ring" ? world.ring.middle : thing ? world[thing].at : spot.set(0, 0.2, 0.25);
    const goal = way.copy(at).applyMatrix4(camera.matrixWorldInverse).z * -1;
    optics.distance = MathUtils.damp(optics.distance, goal, 3.4, seconds);
    optics.aperture = APERTURE * (views.wide.dist / view.dist) ** 1.3;
  }

  draw() {
    const { gl, scene, camera, ring, ball, cube, ground, things, mirror, map, light, lens, optics } = this;
    paint(gl, light, map);
    // Once upside down, for the floor to mirror.
    const solids = [ring, ball, cube];
    for (const mesh of solids) mesh.frustumCulled = false;
    things.uFlip.value = -1;
    ground.visible = false;
    gl.setRenderTarget(mirror);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(scene, camera);
    things.uFlip.value = 1;
    ground.visible = true;
    lens.render(scene, camera, optics, this.time);
  }

  dispose() {
    for (const mesh of [this.ring, this.ball, this.cube, this.ground]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.light.dispose();
    this.map.dispose();
    this.mirror.depthTexture?.dispose();
    this.mirror.dispose();
    this.cageTexture.dispose();
    this.lens.dispose();
  }
}

/** What a floor looks like from above: its top layer. */
function lookOf(system: SystemId): Look {
  const { looks } = systems[system];
  return (system === "concrete" ? looks.topcoat : looks.coating)!;
}

/** A closed net of corners. Their places come from the physics, so each only knows where on the ring it is, from 0 to 1. */
function torus(along: number, around: number) {
  const [us, vs] = [SLICES * along, POINTS * around];
  const at = new Float32Array((us + 1) * (vs + 1) * 3);
  const index: number[] = [];
  for (let i = 0; i <= us; i++) {
    for (let j = 0; j <= vs; j++) {
      const n = i * (vs + 1) + j;
      at.set([i / us, j / vs, 0], n * 3);
      if (i < us && j < vs) index.push(n, n + 1, n + vs + 1, n + 1, n + vs + 2, n + vs + 1);
    }
  }
  return new BufferGeometry().setAttribute("position", new BufferAttribute(at, 3)).setIndex(index);
}

/** A cube with edges as they come out of the mould: rounded by a few millimetres, and broken off here and there. */
function block(half: number) {
  const steps = 56;
  const raw = new BoxGeometry(2, 2, 2, steps, steps, steps);
  raw.deleteAttribute("uv");
  raw.deleteAttribute("normal");
  const made = mergeVertices(raw, 1e-4);
  const at = made.getAttribute("position") as BufferAttribute;
  const broken = new Float32Array(at.count);
  const [corner, inner] = [new Vector3(), new Vector3()];
  // Smooth noise from a few waves is enough for something this rough.
  const noise = ({ x, y, z }: Vector3, size: number) =>
    (Math.sin(x * size + 1.7) * Math.cos(y * size * 1.13 + 0.4) + Math.sin(y * size * 0.91 + 2.1) * Math.cos(z * size * 1.21 + 1.3) + Math.sin(z * size * 1.07 + 0.6) * Math.cos(x * size * 0.87 + 2.9)) / 3;
  for (let n = 0; n < at.count; n++) {
    corner.fromBufferAttribute(at, n);
    // Corners of the net crowd towards the edges, where there is something to see.
    for (const axis of ["x", "y", "z"] as const) corner[axis] = Math.sign(corner[axis]) * (1 - (1 - Math.abs(corner[axis])) ** 1.6);
    const chip = MathUtils.smoothstep(noise(corner, 3.7) + 0.35 * noise(corner, 11), 0.42, 0.72);
    const round = 0.028 + 0.012 * noise(corner, 9) + 0.11 * chip;
    inner.copy(corner).clampScalar(round - 1, 1 - round);
    corner.sub(inner);
    const out = corner.length();
    // How far onto a rounded edge this place is.
    const edge = 1 - Math.max(Math.abs(corner.x), Math.abs(corner.y), Math.abs(corner.z)) / Math.max(out, 1e-6);
    const gone = chip * MathUtils.smoothstep(edge, 0.004, 0.09);
    const rough = gone * (0.018 * noise(inner.clone().add(corner), 41) + 0.012 * noise(inner.clone().add(corner), 83) - 0.014);
    corner.setLength(round + rough).add(inner);
    at.setXYZ(n, corner.x * half, corner.y * half, corner.z * half);
    broken[n] = gone;
  }
  made.computeVertexNormals();
  made.setAttribute("broken", new BufferAttribute(broken, 1));
  raw.dispose();
  return made;
}
