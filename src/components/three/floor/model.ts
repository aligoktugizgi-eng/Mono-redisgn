import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
  type Texture,
} from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import type { LayerId } from "@/lib/floor-layers";
import type { Quality } from "@/lib/three-support";

export const textureFiles = (quality: Quality) => {
  const size = quality === "low" ? "-sm" : "";
  return {
    cut: `/textures/concrete-cut${size}.webp`,
    cutNormal: `/textures/concrete-cut-n${size}.webp`,
    cast: "/textures/concrete-cast.webp",
    castNormal: "/textures/concrete-cast-n.webp",
    quartz: "/textures/quartz.webp",
    quartzNormal: "/textures/quartz-n.webp",
  };
};
export type FloorTextures = Record<keyof ReturnType<typeof textureFiles>, Texture>;

const WIDTH = 3.4;
const DEPTH = 3;

interface Slab {
  id: LayerId;
  /** Height of the underside when assembled, and thickness. Not to scale on purpose. */
  y: number;
  h: number;
  /** How far the layer is cut back so the one below shows. */
  cut: number;
  /** Extra height when the layers are separated. */
  lift: number;
}

const slabs = {
  subbase: { id: "subbase", y: 0, h: 0.42, cut: 0, lift: -1.12 },
  membrane: { id: "membrane", y: 0.42, h: 0.014, cut: 0.1, lift: -0.78 },
  concreteLow: { id: "concrete", y: 0.434, h: 0.26, cut: 0.26, lift: -0.46 },
  reinforcement: { id: "reinforcement", y: 0.694, h: 0.09, cut: 0.42, lift: -0.04 },
  concreteHigh: { id: "concrete", y: 0.694, h: 0.3, cut: 0.84, lift: 0.34 },
  primer: { id: "primer", y: 0.994, h: 0.022, cut: 1.12, lift: 0.7 },
  body: { id: "body", y: 1.016, h: 0.075, cut: 1.4, lift: 1.0 },
  top: { id: "top", y: 1.091, h: 0.05, cut: 1.72, lift: 1.36 },
} satisfies Record<string, Slab>;

export interface LayerFx {
  /** 1 is normal light, lower when another layer is selected. */
  uDim: { value: number };
  /** Rim light on the selected layer. */
  uGlow: { value: number };
}

export interface FloorPart {
  id: LayerId;
  group: Group;
  y: number;
  lift: number;
  hit: Mesh;
  edge: MeshBasicMaterial | null;
}

/** Repeatable random numbers, so the model matches its still picture. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function bounds({ cut }: Slab) {
  return { x0: -WIDTH / 2, x1: WIDTH / 2 - cut, z0: -DEPTH / 2, z1: DEPTH / 2 - cut * 0.42 };
}

/** Straight sawn edges at the back, natural edges where the layer is cut back. */
function outline(slab: Slab, wobble: number, detail: number, seed: number): Vector2[] {
  const { x0, x1, z0, z1 } = bounds(slab);
  const random = seeded(seed * 97);
  const wave = (t: number) =>
    wobble *
    (Math.sin(t * 2.1 + seed) * 0.5 +
      Math.sin(t * 5.3 + seed * 2.3) * 0.3 +
      Math.sin(t * 13.7 + seed * 4.1) * 0.12 +
      // Broken concrete chips at irregular steps. Resin edges stay smooth.
      (random() - 0.5) * detail);
  const points = [new Vector2(x0, -z0), new Vector2(x0, -z1)];
  const steps = 90;
  const fade = (k: number) => Math.min(1, Math.min(k, 1 - k) * 12);
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    points.push(new Vector2(x0 + (x1 - x0) * k, -(z1 + wave(k * 3) * fade(k))));
  }
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    points.push(new Vector2(x1 + wave(k * 3 + 9) * fade(k), -(z1 + (z0 - z1) * k)));
  }
  return points;
}

function extrude(points: Vector2[], height: number, bevel: number, segments: number) {
  const geometry = new ExtrudeGeometry(new Shape(points), {
    depth: height - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: segments,
  });
  geometry.translate(0, 0, bevel).rotateX(-Math.PI / 2);
  return toCreasedNormals(geometry, 0.7);
}

/** Adds the shared dim and rim-light controls to any lit material. */
function withFx<T extends MeshStandardMaterial>(material: T, fx: LayerFx): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, fx);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uDim;\nuniform float uGlow;")
      .replace(
        "#include <opaque_fragment>",
        /* glsl */ `
        float rim = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 2.5 );
        outgoingLight = outgoingLight * uDim + vec3( 0.03, 0.13, 0.3 ) * rim * uGlow;
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => "floor-layer";
  return material;
}

/** A bar with the raised ribs of real reinforcing steel. */
function ribbedBar(length: number, radius: number, rings: number) {
  const geometry = new CylinderGeometry(radius, radius, length, 12, rings);
  const position = geometry.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const r = Math.hypot(x, z);
    if (r < radius * 0.5) continue;
    const angle = Math.atan2(z, x);
    const rib = Math.max(0, Math.sin((y / length) * rings * 1.57 + Math.sin(angle) * 1.6));
    const scale = 1 + 0.16 * rib * Math.abs(Math.cos(angle));
    position.setXYZ(i, x * scale, y, z * scale);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Hooked-end steel fibre. */
function hookedFibre() {
  const points = [
    [-0.13, 0.014],
    [-0.108, 0.014],
    [-0.092, 0],
    [0, 0],
    [0.092, 0],
    [0.108, 0.014],
    [0.13, 0.014],
  ].map(([x, y]) => new Vector3(x, y, 0));
  return new TubeGeometry(new CatmullRomCurve3(points, false, "catmullrom", 0.1), 18, 0.0042, 5);
}

/** Crushed stone: a facetted, irregular lump. */
function crushedStone(seed: number, detail: number) {
  const random = seeded(seed);
  let geometry: BufferGeometry = new IcosahedronGeometry(1, detail);
  geometry.deleteAttribute("normal");
  const uv = geometry.getAttribute("uv").clone();
  const planes = Array.from({ length: 9 }, () => ({
    normal: new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
    distance: 0.62 + random() * 0.25,
  }));
  const position = geometry.getAttribute("position") as BufferAttribute;
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    for (const plane of planes) {
      const over = point.dot(plane.normal) - plane.distance;
      if (over > 0) point.addScaledVector(plane.normal, -over);
    }
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.setAttribute("uv", uv);
  geometry = toCreasedNormals(geometry, 0.45);
  return geometry;
}

export function buildFloor(textures: FloorTextures, quality: Quality, anisotropy: number) {
  const high = quality === "high";
  const setup = (texture: Texture, repeat: number, colour: boolean) => {
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set(repeat, repeat);
    texture.anisotropy = anisotropy;
    if (colour) texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
  };
  setup(textures.cut, 0.95, true);
  setup(textures.cutNormal, 0.95, false);
  setup(textures.cast, 0.6, true);
  setup(textures.castNormal, 0.6, false);
  setup(textures.quartz, 1.5, true);
  setup(textures.quartzNormal, 1.5, false);

  const fx = Object.fromEntries(
    Object.values(slabs).map(({ id }) => [id, { uDim: { value: 1 }, uGlow: { value: 0 } }]),
  ) as Record<LayerId, LayerFx>;

  const root = new Group();
  const parts: FloorPart[] = [];
  const disposables: { dispose: () => void }[] = Object.values(textures);
  const keep = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const addPart = (slab: Slab, build: (group: Group) => void, line: Vector2[] | null) => {
    const group = new Group();
    build(group);

    const { x0, x1, z0, z1 } = bounds(slab);
    const hit = new Mesh(keep(new BoxGeometry(x1 - x0, Math.max(slab.h, 0.07), z1 - z0)));
    hit.position.set((x0 + x1) / 2, slab.h / 2, (z0 + z1) / 2);
    hit.visible = false;
    hit.userData.id = slab.id;
    group.add(hit);

    let edge: MeshBasicMaterial | null = null;
    if (line) {
      // The levelling-laser line from the hero, traced around the selected layer.
      const path = new CatmullRomCurve3(
        line.map((p) => new Vector3(p.x, slab.h * 0.5, -p.y)),
        true,
        "catmullrom",
        0,
      );
      edge = keep(new MeshBasicMaterial({ color: new Color(0.5, 1.5, 3), transparent: true, opacity: 0 }));
      const mesh = new Mesh(keep(new TubeGeometry(path, 420, 0.0065, 5, true)), edge);
      mesh.renderOrder = 2;
      group.add(mesh);
    }
    group.position.y = slab.y;
    root.add(group);
    parts.push({ id: slab.id, group, y: slab.y, lift: slab.lift, hit, edge });
  };

  const addSolid = (
    slab: Slab,
    shape: { wobble: number; detail: number; bevel: number; segments: number; seed: number },
    materials: Material | Material[],
    shadow = true,
  ) => {
    const points = outline(slab, shape.wobble, shape.detail, shape.seed);
    addPart(
      slab,
      (group) => {
        const mesh = new Mesh(keep(extrude(points, slab.h, shape.bevel, shape.segments)), materials);
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        group.add(mesh);
      },
      points,
    );
  };

  /* Subbase: a dark compacted core with crushed stone set into every visible face. */
  const stoneMaterial = keep(
    withFx(new MeshStandardMaterial({ map: textures.cast, roughness: 0.92, envMapIntensity: 0.7 }), fx.subbase),
  );
  const coreMaterial = keep(
    withFx(
      new MeshStandardMaterial({
        color: 0x5d636c,
        map: textures.cut,
        normalMap: textures.cutNormal,
        roughness: 1,
        envMapIntensity: 0.4,
      }),
      fx.subbase,
    ),
  );
  addPart(
    slabs.subbase,
    (group) => {
      const { h } = slabs.subbase;
      const core = new Mesh(keep(new BoxGeometry(WIDTH - 0.07, h - 0.045, DEPTH - 0.07)), coreMaterial);
      core.position.y = h / 2 - 0.02;
      core.castShadow = core.receiveShadow = true;
      group.add(core);

      const kinds = 5;
      const each = high ? 600 : 360;
      const random = seeded(11);
      const matrix = new Matrix4();
      const colour = new Color();
      for (let kind = 0; kind < kinds; kind++) {
        const mesh = new InstancedMesh(keep(crushedStone(20 + kind, high ? 3 : 2)), stoneMaterial, each);
        for (let i = 0; i < each; i++) {
          const size = 0.03 + random() ** 1.9 * (high ? 0.066 : 0.08);
          const face = random();
          let x = (random() - 0.5) * (WIDTH - 0.06);
          let y = random() * (h - 0.07) + 0.03;
          let z = (random() - 0.5) * (DEPTH - 0.06);
          // Stones sit just inside each face, as in a clean trench cut.
          if (face < 0.42) y = h - size * 0.8 - 0.004;
          else if (face < 0.57) x = WIDTH / 2 - size * 0.8;
          else if (face < 0.72) x = -WIDTH / 2 + size * 0.8;
          else if (face < 0.86) z = DEPTH / 2 - size * 0.8;
          else z = -DEPTH / 2 + size * 0.8;
          matrix.compose(
            new Vector3(x, y, z),
            new Quaternion().setFromEuler(new Euler(random() * 6.3, random() * 6.3, random() * 6.3)),
            new Vector3(size, size * (0.65 + random() * 0.35), size),
          );
          mesh.setMatrixAt(i, matrix);
          const tone = 0.42 + random() * 0.75;
          const warm = (random() - 0.5) * 0.12;
          mesh.setColorAt(i, colour.setRGB(tone * (0.98 + warm), tone, tone * (1.05 - warm)));
        }
        mesh.castShadow = mesh.receiveShadow = true;
        keep(mesh);
        group.add(mesh);
      }
    },
    outline(slabs.subbase, 0, 0, 1),
  );

  /* Membrane: a creased polythene sheet. */
  addSolid(
    slabs.membrane,
    { wobble: 0.02, detail: 0, bevel: 0.003, segments: 1, seed: 3 },
    keep(
      withFx(
        new MeshPhysicalMaterial({
          color: 0x0d2a4c,
          roughness: 0.32,
          normalMap: textures.castNormal,
          normalScale: new Vector2(0.55, 0.55),
          clearcoat: 0.5,
          clearcoatRoughness: 0.3,
        }),
        fx.membrane,
      ),
    ),
  );

  /* Concrete, in two lifts so the reinforcement can be shown between them. */
  const concreteCut = keep(
    withFx(
      new MeshStandardMaterial({
        map: textures.cut,
        normalMap: textures.cutNormal,
        normalScale: new Vector2(0.9, 0.9),
        roughness: 0.62,
        envMapIntensity: 0.85,
      }),
      fx.concrete,
    ),
  );
  const concreteCast = keep(
    withFx(
      new MeshStandardMaterial({
        color: 0xd4dbe4,
        map: textures.cast,
        normalMap: textures.castNormal,
        normalScale: new Vector2(0.7, 0.7),
        roughness: 0.78,
        envMapIntensity: 0.8,
      }),
      fx.concrete,
    ),
  );
  addSolid(slabs.concreteLow, { wobble: 0.03, detail: 0.3, bevel: 0.012, segments: 2, seed: 5 }, [
    concreteCast,
    concreteCut,
  ]);

  /* Reinforcement: ribbed mesh and hooked steel fibres. */
  const steel = keep(
    withFx(
      new MeshStandardMaterial({ color: 0x9aa5b2, metalness: 1, roughness: 0.34, envMapIntensity: 1.25 }),
      fx.reinforcement,
    ),
  );
  addPart(
    slabs.reinforcement,
    (group) => {
      const { x0, x1, z0, z1 } = bounds(slabs.reinforcement);
      const matrix = new Matrix4();
      const turn = new Quaternion();
      const unit = new Vector3(1, 1, 1);
      const rows = (
        count: number,
        length: number,
        place: (k: number) => Vector3,
        rotation: Euler,
      ) => {
        const mesh = new InstancedMesh(keep(ribbedBar(length, 0.02, high ? 150 : 90)), steel, count);
        for (let i = 0; i < count; i++) {
          matrix.compose(place(i / (count - 1)), turn.setFromEuler(rotation), unit);
          mesh.setMatrixAt(i, matrix);
        }
        mesh.castShadow = mesh.receiveShadow = true;
        keep(mesh);
        group.add(mesh);
      };
      const inset = 0.16;
      rows(
        8,
        x1 - x0,
        (k) => new Vector3((x0 + x1) / 2, 0.022, z0 + inset + (z1 - z0 - inset * 2) * k),
        new Euler(0, 0, Math.PI / 2),
      );
      rows(
        9,
        z1 - z0,
        (k) => new Vector3(x0 + inset + (x1 - x0 - inset * 2) * k, 0.06, (z0 + z1) / 2),
        new Euler(Math.PI / 2, 0, 0),
      );

      const random = seeded(31);
      const count = high ? 520 : 300;
      const fibres = new InstancedMesh(keep(hookedFibre()), steel, count);
      for (let i = 0; i < count; i++) {
        matrix.compose(
          new Vector3(
            x0 + 0.12 + random() * (x1 - x0 - 0.24),
            0.012 + random() * 0.1,
            z0 + 0.12 + random() * (z1 - z0 - 0.24),
          ),
          turn.setFromEuler(new Euler(random() * 6.3, random() * 6.3, (random() - 0.5) * 0.5, "YXZ")),
          unit,
        );
        fibres.setMatrixAt(i, matrix);
      }
      fibres.castShadow = high;
      keep(fibres);
      group.add(fibres);
    },
    null,
  );

  addSolid(slabs.concreteHigh, { wobble: 0.04, detail: 0.3, bevel: 0.012, segments: 2, seed: 8 }, [
    concreteCast,
    concreteCut,
  ]);

  /* Primer: a clear, wet film. */
  addSolid(
    slabs.primer,
    { wobble: 0.05, detail: 0, bevel: 0.009, segments: 3, seed: 2 },
    keep(
      withFx(
        new MeshPhysicalMaterial({
          color: 0x2d5f8c,
          roughness: 0.1,
          clearcoat: 1,
          clearcoatRoughness: 0.05,
          transparent: true,
          opacity: 0.62,
          normalMap: textures.castNormal,
          normalScale: new Vector2(0.08, 0.08),
        }),
        fx.primer,
      ),
    ),
    false,
  );

  /* Body coat: pigmented resin with broadcast quartz. */
  addSolid(
    slabs.body,
    { wobble: 0.05, detail: 0, bevel: 0.022, segments: high ? 5 : 3, seed: 6 },
    keep(
      withFx(
        new MeshPhysicalMaterial({
          color: 0x7d9cc4,
          map: textures.quartz,
          normalMap: textures.quartzNormal,
          normalScale: new Vector2(0.9, 0.9),
          roughness: 0.4,
          clearcoat: 0.35,
          clearcoatRoughness: 0.35,
        }),
        fx.body,
      ),
    ),
  );

  /* Top coat: deep navy, poured and glossy. */
  addSolid(
    slabs.top,
    { wobble: 0.055, detail: 0, bevel: 0.02, segments: high ? 7 : 4, seed: 9 },
    keep(
      withFx(
        new MeshPhysicalMaterial({
          color: 0x07203f,
          roughness: 0.16,
          clearcoat: 1,
          clearcoatRoughness: 0.025,
          ior: 1.55,
          normalMap: textures.castNormal,
          normalScale: new Vector2(0.018, 0.018),
          clearcoatNormalMap: textures.castNormal,
          clearcoatNormalScale: new Vector2(0.012, 0.012),
          envMapIntensity: 1.35,
        }),
        fx.top,
      ),
    ),
  );

  return { root, parts, fx, dispose: () => disposables.forEach((item) => item.dispose()) };
}

export const modelCentre = 0.62;
