import {
  Group,
  Mesh,
  PlaneGeometry,
  Matrix4,
  MirroredRepeatWrapping,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
  Vector4,
  type IUniform,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  type ShaderMaterial,
  type WebGLRenderer,
} from "three";
import type { SystemId } from "@/lib/floor-systems";
import { FINER } from "../lens";
import { Drops } from "./drops";
import { Glass } from "./glass";
import {
  coat,
  concreteMaterial,
  groundMaterial,
  quartzMaterial,
  sheetMaterial,
  steelMaterial,
  type Focus,
  type Overhead,
  type Shared,
  type SheetKind,
  type SheetMaterial,
  type Surfaces,
} from "./materials";
import { partIds, systems, type PartId, type Setup } from "./systems";

/** Half the width and depth of the model. The shaders use the same numbers. */
export const HALF = { x: 1.2, z: 0.85 };

/** Where a pour starts and ends, in metres along its course. `set` means done and dry, which costs nothing to draw. */
export const fronts = { dry: -1.75, done: 2, set: 9 };

/** Where a front passes the broken corner. */
const CORNER = 1.4;

/** Texture files, in full size or with "-sm" for phones. */
export const surfaceFiles = (size: string) => ({
  sides: `/textures/floor-sides${size}.webp`,
  sidesDetail: `/textures/floor-sides-n${size}.webp`,
  top: `/textures/floor-top${size}.webp`,
  topDetail: `/textures/floor-top-n${size}.webp`,
  polished: `/textures/floor-polished${size}.webp`,
  strata: `/textures/floor-strata${size}.webp`,
  quartz: `/textures/floor-quartz${size}.webp`,
  resin: "/textures/floor-resin.webp",
  foil: `/textures/floor-foil${size}.webp`,
  hall: `/textures/hall${size}.webp`,
});

/** How much of the front corner is cut away, so every layer shows a step. Matches assets/floor/model.py. */
export const cuts: Record<PartId, number> = { topcoat: 1.5, coating: 1, primer: 0.8, base: 0.5, underlay: 0.22 };
/** Heights the parts were built at. Systems stretch them. */
const talls: Record<PartId, number> = { topcoat: 0.06, coating: coat.tall, primer: 0.034, base: 0.44, underlay: 0.014 };
/** The three pours of the coating: corner cut, foot, height. Then the top: -1 is open quartz, 1 takes the highlight. */
export const pours = [
  [1, 0, 0.04, 0],
  [1.14, 0.038, 0.052, -1],
  [1.28, 0.086, 0.114, 1],
] as const;

/** Pixel layout of the side picture, as written by assets/floor/textures.py. */
const atlas = (() => {
  const size = 3072;
  const unit = 840 * (size / 2048);
  const pad = Math.round(8 * (size / 2048));
  const row = Math.round(0.44 * unit);
  const top = (i: number) => (pad + i * (row + 2 * pad)) / size;
  return { rows: new Vector4(top(0), top(1), top(2), top(3)), scale: unit / size };
})();

export interface Part {
  id: PartId;
  group: Group;
  focus: Focus;
  /** Animated. `shown` runs from 0 to 1. */
  setup: Setup & { shown: number };
  /** Extra rise and growth while picked. */
  rise: number;
  grow: number;
  /** How far it hovers above or below its place, in metres. */
  hover: number;
  /** Height of that place, how far a hand has lifted it from there, and how fast it moves, see Lift. */
  home: number;
  heave: number;
  speed: number;
  cut: number;
  sheets: SheetMaterial[];
}

export type Animate = (target: object, values: object) => void;

export interface Floor {
  root: Group;
  parts: Record<PartId, Part>;
  shared: Shared;
  ground: Focus;
  /** How far each layer has been laid, from the lowest up, with every pour it takes. See `fronts`. A slab that was there before has none. */
  pours: (system: SystemId) => IUniform<number>[][];
  /** The same for that slab, to take it away. */
  slab: IUniform<number>;
  /** Water that beads on the sealed surface. */
  drops: Drops;
  /** Gets everything ready for one exposure of many, counted from 1, or with 0 for the live picture. */
  exposure: (count: number) => void;
  /** Draws what the clear top coat lets through, ahead of the picture itself. Where it is blended instead, this does nothing. */
  ahead: (gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, width: number, height: number) => void;
  /** Turns the model into another system. The caller decides how the values travel. */
  dress: (system: SystemId, animate: Animate) => void;
  /** Places every part for an opening between 0 and 1. */
  arrange: (open: number) => void;
  dispose: () => void;
}

/** Where the first look into a satin edge starts, as an angle. */
const LOOK = 0.7;

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** Cut edges as other layers mirror them: light caught in resin, or bare concrete. */
const brinks = { resin: new Vector4(0.075, 0.085, 0.1), stone: new Vector4(0.15, 0.148, 0.143) };

/** With `clear`, the top coat is a real plate of glass, which takes a second look at the scene. */
export function buildFloor(source: Object3D, surfaces: Surfaces, anisotropy: number, clear: boolean): Floor {
  for (const texture of Object.values(surfaces)) {
    texture.flipY = false;
    texture.anisotropy = anisotropy;
  }
  for (const name of ["sides", "top", "polished", "strata", "hall"] as const) surfaces[name].colorSpace = SRGBColorSpace;
  for (const name of ["strata", "quartz", "resin", "foil"] as const) surfaces[name].wrapS = surfaces[name].wrapT = RepeatWrapping;
  // The floor of the hall is paved with it.
  surfaces.polished.wrapS = surfaces.polished.wrapT = MirroredRepeatWrapping;
  surfaces.hall.wrapS = MirroredRepeatWrapping;

  source.updateMatrixWorld(true);
  const meshes = new Map<string, Mesh>();
  source.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const mesh = object.clone(false) as Mesh;
    object.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.frustumCulled = false;
    meshes.set((object.material as { name: string }).name, mesh);
  });

  const shared: Shared = {
    uRig: { value: new Vector2(1, 0) },
    uPower: { value: 1 },
    uFine: { value: 0 },
    uLook: { value: new Vector2(LOOK, 0.5) },
    uTubes: { value: new Vector4(1, 1, 1, 1) },
    uHand: { value: new Vector4() },
    uWild: { value: 1 },
    uHall: { value: surfaces.hall },
  };
  const made: ShaderMaterial[] = [];
  const root = new Group();
  const focusOf = (cut: number): Focus => ({
    uLayer: { value: new Vector4(cut, 0, 1, 1) },
    uDim: { value: 1 },
    uGlow: { value: 0 },
    uScan: { value: -9 },
  });

  const parts = Object.fromEntries(
    partIds.map((id): [PartId, Part] => {
      const group = new Group();
      root.add(group);
      const setup = { rest: 0, lift: 0, tall: talls[id], stops: 0, joined: 0, shown: 0 };
      return [id, { id, group, focus: focusOf(cuts[id]), setup, rise: 0, grow: 0, hover: 0, home: 0, heave: 0, speed: 0, cut: cuts[id], sheets: [] }];
    }),
  ) as Record<PartId, Part>;

  /** What each part does to the light below it. */
  const block = (cut: number, stops: number): Overhead => ({ slab: new Vector4(cut, 0, 0, stops), brink: brinks.stone.clone().setW(fronts.set) });
  const blocks = Object.fromEntries(partIds.map((id) => [id, block(cuts[id], 0)])) as Record<PartId, Overhead>;
  const pourBlocks = pours.map(([cut]) => block(cut, 1)) as [Overhead, Overhead, Overhead];

  const place = <M extends ShaderMaterial>(id: PartId, name: string, material: M, order: number, holder?: Group) => {
    const mesh = meshes.get(name);
    if (!mesh) throw new Error(`floor.glb has no "${name}"`);
    mesh.material = material;
    mesh.renderOrder = order;
    made.push(material);
    (holder ?? parts[id].group).add(mesh);
    return mesh;
  };
  /** The slab is cast, and the sheet under it rolled out, whatever happens above them. */
  const cast: IUniform<number> = { value: fronts.set };
  const own = { base: { value: 1 }, underlay: { value: 0 } };
  const on = (id: PartId, above: Overhead[]) => ({
    above,
    shared: id === "base" || id === "underlay" ? { ...shared, uWild: own[id] } : shared,
    focus: parts[id].focus,
  });
  const rim = HALF.x + HALF.z - cuts.topcoat;
  const outline = [[-HALF.x, -HALF.z], [HALF.x, -HALF.z], [HALF.x, rim - HALF.x], [rim - HALF.z, HALF.z], [-HALF.x, HALF.z]] as const;
  const glass = clear ? new Glass(parts.topcoat.group, outline, () => drops.group) : undefined;
  const plain = systems.coating.looks;
  const sheet = (id: PartId, name: string, above: Overhead[], order: number, holder?: Group, kind: SheetKind = "plain") => {
    const start = plain[id] ?? systems.concrete.looks[id]!;
    const shape = new Vector4(cuts[id], 0, talls[id], 1);
    const material = sheetMaterial(on(id, above), surfaces, start, shape, kind, kind === "clear" ? glass : undefined);
    parts[id].sheets.push(material);
    place(id, name, material, order, holder);
    return material;
  };

  const { topcoat, coating, primer, base } = blocks;
  // Drawn from the top down, so upper layers hide the lower ones before those are shaded. A top coat that is blended comes last.
  const slab = on("base", [topcoat, coating, primer]);
  const holders = pours.map(() => {
    const group = new Group();
    parts.coating.group.add(group);
    return group;
  }) as [Group, Group, Group];
  const [, second, third] = pourBlocks;
  const poured = [
    sheet("coating", "coat-0", [topcoat, third, second], 2, holders[0]),
    sheet("coating", "coat-1", [topcoat, third], 1, holders[1]),
    sheet("coating", "coat-2", [topcoat], 0, holders[2], "deep"),
  ];
  const rain = quartzMaterial(on("coating", [topcoat, third]), coat.bed);
  const quartz = new Group();
  parts.coating.group.add(quartz);
  for (const name of meshes.keys()) if (name.startsWith("grain-")) place("coating", name, rain, 1, quartz);
  const primed = sheet("primer", "primer", [topcoat, coating], 3);
  place("base", "sides", concreteMaterial(slab, surfaces, true, cast), 4);
  place("base", "top", concreteMaterial(slab, surfaces, false, cast), 4);
  place("base", "fibres", steelMaterial(slab, cast), 4);
  const rolled = sheet("underlay", "underlay", [base], 5, undefined, "foil");
  const sealed = sheet("topcoat", "topcoat", [], glass ? -1 : 7, undefined, "clear");

  const ground = focusOf(cuts.base);
  const lying = { above: [base], shared, focus: focusOf(cuts.underlay) };
  const { geometry, position, scale } = meshes.get("crumbs")!;
  // The second time as their own reflections.
  const crumbs = [false, true].map((mirrored) => {
    const mesh = new Mesh(geometry, concreteMaterial(lying, surfaces, true, undefined, mirrored));
    mesh.position.copy(position);
    mesh.scale.copy(scale);
    if (mirrored) mesh.applyMatrix4(new Matrix4().makeScale(1, -1, 1));
    mesh.frustumCulled = false;
    made.push(mesh.material);
    return mesh;
  });
  const floor = new Mesh(
    new PlaneGeometry(70, 70).rotateX(-Math.PI / 2),
    groundMaterial({ above: [topcoat, coating, primer], shared, focus: ground }, surfaces, atlas, cast),
  );
  floor.position.y = -0.001;
  floor.renderOrder = 6;
  made.push(floor.material);
  const drops = new Drops(shared, HALF, (x, z) =>
    Math.min(HALF.x - Math.abs(x), HALF.z - Math.abs(z), (HALF.x + HALF.z - cuts.topcoat - x - z) * Math.SQRT1_2),
  );
  root.add(...crumbs, floor, drops.group);

  const [first, bed, last] = poured.map(({ uniforms }) => uniforms.uFront) as [IUniform<number>, IUniform<number>, IUniform<number>];
  const pourList = (id: SystemId) => {
    const { parts: used } = systems[id];
    return [
      ...(used.underlay ? [[rolled.uniforms.uFront], [cast]] : [[], [primed.uniforms.uFront]]),
      used.coating?.joined === 0 ? [first, rain.uniforms.uFront as IUniform<number>, bed, last] : [last],
      [sealed.uniforms.uFront],
    ];
  };

  const dress = (id: SystemId, animate: Animate) => {
    const system = systems[id];
    shared.uWild.value = system.wild;
    for (const part of Object.values(parts)) {
      const setup = system.parts[part.id];
      animate(part.setup, setup ? { ...setup, shown: 1 } : { shown: 0, stops: 0, tall: 0.002 });
      const look = system.looks[part.id];
      if (!look) continue;
      for (const { uniforms } of part.sheets) {
        animate(uniforms.uBody.value, { r: look.body.r, g: look.body.g, b: look.body.b });
        animate(uniforms.uPeel.value, { x: look.peel.x, y: look.peel.y });
        animate(uniforms.uDensity, { value: look.density });
        animate(uniforms.uRough, { value: look.rough });
        animate(uniforms.uMineral, { value: look.mineral });
        animate(uniforms.uGround, { value: look.ground });
        animate(uniforms.uStrata, { value: look.strata });
        animate(uniforms.uEdge, { value: look.edge });
        animate(uniforms.uTrowel, { value: look.trowel });
      }
    }
  };

  const arrange = (open: number) => {
    let order = 0;
    own.base.value = cast.value < fronts.set ? 1 : shared.uWild.value;
    own.underlay.value = rolled.uniforms.uFront.value < fronts.set ? 0 : 1;
    for (const id of partIds) {
      const part = parts[id];
      const { group, setup, focus } = part;
      const visible = setup.shown > 0.01;
      group.visible = visible;
      // Upper layers leave first and land last, like lifting a stack from the top.
      const away = smooth(visible ? order++ * 0.07 : 0, 1, open);
      part.home = setup.rest + (setup.lift + part.rise + part.hover) * away;
      const y = part.home + part.heave;
      const width = 1 + part.grow;
      group.position.y = y;
      group.scale.set(width, id === "coating" ? 1 : setup.tall / talls[id], width);
      part.cut = id === "coating" ? pours[0][0] + (pours[2][0] - pours[0][0]) * setup.joined : cuts[id];
      focus.uLayer.value.set(part.cut, y, setup.tall, width);
      blocks[id].slab.set(part.cut, y, y + setup.tall, visible ? setup.stops : 0);
      if (!visible) blocks[id].slab.z = y;
      const { brink } = blocks[id];
      const [sheet] = part.sheets;
      if (sheet) {
        const { uMineral, uFront } = sheet.uniforms;
        brink.lerpVectors(brinks.resin, brinks.stone, uMineral.value);
        brink.w = id === "coating" && setup.joined > 0.5 ? last.value : uFront.value;
      } else brink.w = cast.value;

      if (id === "coating") {
        pours.forEach(([cut, foot, tall, top], i) => {
          const last = i === 2;
          const from = last ? foot * (1 - setup.joined) : foot;
          const height = last ? tall + (setup.tall - tall) * setup.joined : tall * (1 - setup.joined);
          const holder = holders[i as 0 | 1 | 2];
          holder.position.y = from;
          holder.scale.y = Math.max(height, 1e-4) / tall;
          holder.visible = height > 0.001;
          poured[i]!.uniforms.uShape.value.set(cut, from, Math.max(height, 1e-4), top);
          const block = pourBlocks[i as 0 | 1 | 2];
          block.slab.set(cut, y + from, y + from + height, holder.visible ? 1 : 0);
          block.brink.w = poured[i]!.uniforms.uFront.value;
        });
        quartz.visible = setup.joined < 0.02;
      } else {
        for (const { uniforms } of part.sheets) uniforms.uShape.value.z = setup.tall;
      }
    }
    ground.uLayer.value.set(cuts.base, blocks.base.slab.y, parts.base.setup.tall, 1);
    for (const { uniforms } of parts.primer.sheets) uniforms.uBelow.value.set(cuts.base, blocks.base.slab.z);
    glass?.uniforms.uNext.value.set(parts.coating.setup.joined < 0.5 ? pours[2][0] : parts.coating.cut, blocks.coating.slab.z);
    drops.lie(cuts.topcoat, blocks.topcoat.slab.z, parts.topcoat.group.scale.x);
    // They broke off the corner of a slab that was there before, and go with it.
    for (const mesh of crumbs) mesh.visible = parts.underlay.setup.shown < 0.5 && cast.value > CORNER;
  };

  const now: Animate = (target, values) => Object.assign(target, values);
  dress("coating", now);
  arrange(0);

  return {
    root,
    parts,
    shared,
    ground,
    pours: pourList,
    slab: cast,
    drops,
    dress,
    arrange,
    exposure: (count) => {
      shared.uFine.value = count > 0 ? FINER : 0;
      shared.uLook!.value.set(LOOK + count * 2.1, (0.5 + count * 0.618034) % 1);
    },
    ahead: (gl, scene, camera, width, height) => {
      const { uMineral, uDensity } = sealed.uniforms;
      glass?.draw(gl, scene, camera, width, height, parts.topcoat.setup.tall, uMineral.value > 0 || uDensity.value > 0.99);
    },
    dispose: () => {
      made.forEach((item) => item.dispose());
      drops.dispose();
      glass?.dispose();
      floor.geometry.dispose();
    },
  };
}
