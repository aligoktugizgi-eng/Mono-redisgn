/** Browser side of render.mjs: draws the film one frame at a time, with the floor, the lens and the light of the site. */
import { Color, CustomToneMapping, InstancedMesh, MathUtils, Matrix4, PerspectiveCamera, Quaternion, Scene, TextureLoader, Vector3, Vector4, WebGLRenderer, type BufferAttribute, type InstancedBufferAttribute, type Mesh, type ShaderMaterial, type Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { ConvexGeometry } from "three/addons/geometries/ConvexGeometry.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Dust } from "@/components/three/floor/dust";
import { coat, type Surfaces } from "@/components/three/floor/materials";
import { bead } from "@/components/three/floor/drops";
import { buildFloor, cuts, fronts, HALF, surfaceFiles } from "@/components/three/floor/model";
import { CLOSER, LENS, stand } from "@/components/three/floor/rig";
import { Lens } from "@/components/three/lens";
import settled from "../floor/quartz.json";
import { at, ready } from "./sheet";
import { lamps, LENGTH, low, rains, spot } from "./timeline";

/** Share of a frame for which the shutter is open, as in a cinema camera. */
const SHUTTER = 0.5;
/** Upright pictures see less to the sides, so the camera steps back by this much. */
const BACK = 1.42;

const gl = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
gl.setPixelRatio(devicePixelRatio);
gl.setSize(innerWidth, innerHeight);
gl.toneMapping = CustomToneMapping;
document.body.append(gl.domElement);
const [width, height] = [gl.domElement.width, gl.domElement.height];
const upright = height > width;

const loader = new TextureLoader();
const files = Object.entries(surfaceFiles(""));
const [model, ...pictures] = await Promise.all([
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/models/floor.glb"),
  ...files.map(([, file]) => loader.loadAsync(file)),
  ready,
]);
const surfaces = Object.fromEntries(files.map(([name], i) => [name, pictures[i] as Texture])) as unknown as Surfaces;
const floor = buildFloor(model.scene, surfaces, 16, true);
floor.dress("coating", (target, values) => Object.assign(target, values));
const lens = new Lens(gl, { page: new Color("#050505"), taps: 40, reach: 5, fall: [0.95, 2], rests: true, smears: false });
lens.setSize(width, height, Math.min(width, height));
const dust = new Dust(floor.shared, 170);
const scene = new Scene();
scene.background = new Color(0, 0, 0);
scene.add(floor.root);
const camera = new PerspectiveCamera(LENS, width / height, 0.08, 40);
if (upright) camera.fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(LENS / 2)) * 1.25));
camera.updateProjectionMatrix();
const optics = { distance: 2, aperture: 0 };

/** Changes one place of a shader, and says so if that place is gone. */
function patch(material: ShaderMaterial, kind: "vertexShader" | "fragmentShader", ...changes: [find: string, put: string][]) {
  for (const [find, put] of changes) {
    if (material[kind].split(find).length !== 2) throw new Error(`The shader has changed. Not found once: ${find}`);
    material[kind] = material[kind].replace(find, () => put);
  }
}

// ---------------------------------------------------------------- the low lamp
/** Where it is, and how strong. */
const lamp = { uLow: { value: new Vector4(spot.x + low.x, 0, spot.z + low.z, 0) } };
const lowLight = /* glsl */ `
  uniform vec4 uLow;
  const vec3 SPOT = vec3( ${spot.x}, ${cuts.base > 0 ? "0.44" : "0.0"}, ${spot.z} );
  /** Light that arrives from it, and the way back to it. */
  float beam( vec3 p, out vec3 way ) {
    vec3 from = uLow.xyz - p;
    float far = length( from );
    way = from / far;
    float off = acos( clamp( dot( way, normalize( uLow.xyz - SPOT ) ), -1.0, 1.0 ) );
    return uLow.w * ( smoothstep( ${low.beam}, ${low.beam * 0.35}, off ) + 0.014 ) / ( far * far );
  }
`;

/** The top of the slab, and how its picture lies on it: u = x * a + b, v = z * c + d. */
const slabTop = (floor.parts.base.group.children as Mesh<Mesh["geometry"], ShaderMaterial>[]).find(({ material: { defines } }) => defines.CAST !== undefined && defines.SIDE === undefined)!;
const lies = (() => {
  const [points, places] = [slabTop.geometry.getAttribute("position"), slabTop.geometry.getAttribute("uv")];
  const line = (from: (i: number) => number, to: (i: number) => number) => {
    let [low_, high] = [0, 0];
    for (let i = 0; i < points.count; i++) {
      if (from(i) < from(low_)) low_ = i;
      if (from(i) > from(high)) high = i;
    }
    const steep = (to(high) - to(low_)) / (from(high) - from(low_));
    return [steep, to(low_) - from(low_) * steep] as const;
  };
  return new Vector4(...line((i) => points.getX(i), (i) => places.getX(i)), ...line((i) => points.getZ(i), (i) => places.getY(i)));
})();

// ---------------------------------------------------------------- water
const water = floor.drops.group.children as Mesh<Mesh["geometry"], ShaderMaterial>[];
/** x, z, radius, and when it lands, 0 to 1. */
const drops = water[0]!.geometry.getAttribute("drop") as InstancedBufferAttribute;
for (let i = 0; i < drops.count; i++) {
  const near = Math.hypot(drops.getX(i) - spot.x, drops.getY(i) - spot.z) < drops.getZ(i) + spot.size * 1.5;
  if (near) drops.setZ(i, 0);
  // After the first drop, a pause. Then they come faster and faster.
  drops.setW(i, 0.42 + 0.58 * drops.getW(i) ** 0.7);
}
drops.setXYZW(0, spot.x, spot.z, spot.size, 0);
// Seen from this close, it needs more faces than on the site.
const finer = bead(128, 72);
finer.setAttribute("drop", drops);
const soaks = { value: 0 };
for (const mesh of water) {
  mesh.geometry = finer;
  const { material } = mesh;
  Object.assign(material.uniforms, lamp, { uSoaks: soaks, uStone: { value: surfaces.top }, uLies: { value: lies } });
  patch(
    material,
    "vertexShader",
    ["uniform vec2 uWet;", "uniform vec2 uWet;\nuniform float uSoaks;"],
    // On film the shutter draws the streak of a falling drop. The live scene has to fake it with a long shape.
    ["1.0 + 2.2 * ( 1.0 - air )", "1.0 + 0.3 * ( 1.0 - air )"],
    ["sqrt( rest / tall ) : 0.62", "sqrt( rest / tall ) : 0.94"],
    // In the air it is a whole ball. Its foot forms when it lands.
    [
      "float size = drop.z;",
      /* glsl */ `float size = drop.z;
        bool flies = uWet.x - 0.32 - drop.w * 1.38 <= 0.0;
        vec3 body = position, skin = normal;
        if ( flies ) {
          float down = acos( clamp( normal.y, -1.0, 1.0 ) ) * 1.68903;
          float round_ = atan( normal.z, normal.x );
          skin = vec3( sin( down ) * cos( round_ ), cos( down ), sin( down ) * sin( round_ ) );
          body = skin + vec3( 0.0, 1.0, 0.0 );
        }`,
    ],
    ["position.x * wide, position.y * tall, position.z * wide", "body.x * wide, body.y * tall, body.z * wide"],
    ["normalize( normal / vec3( wide, tall, wide ) )", "normalize( skin / vec3( wide, tall, wide ) )"],
    ["vHigh = position.y;", "vHigh = flies ? 1.0 : position.y;\nvDrop = vec4( drop.x, drop.y, size, flies ? -1.0 : 1.0 - gone );"],
    ["varying vec3 vWorld;", "varying vec3 vWorld;\nvarying vec4 vDrop;"],
    ["float turn = atan(", "float gone = uSoaks * smoothstep( 0.03, 0.4 + size * 9.0, age );\ntall *= 1.0 - gone;\nwide *= 1.0 + 0.45 * gone;\nfloat turn = atan("],
    ["* uWet.y * step( air, 0.999 )", "* uWet.y * step( air, 0.999 ) * step( gone, 0.99 )"],
  );
  // On concrete it shows the wet concrete under it, not the hall.
  patch(
    material,
    "fragmentShader",
    ["uniform vec4 uUnder;", `uniform vec4 uUnder;\nuniform float uSoaks;\nuniform sampler2D uStone;\nuniform vec4 uLies;\nvarying vec4 vDrop;\n${lowLight}`],
    [
      "colour += through * ( 1.0 - shine );",
      /* glsl */ `vec3 way;
        float here = beam( vWorld, way );
        // The low lamp, small and hard in the drop's skin, and a pale sheet that hangs over the set.
        colour += WHITE * here * shine * 420.0 * exp( ( dot( r, way ) - 1.0 ) / 0.0006 );
        vec2 sheet = abs( r.xz / max( r.y, 0.05 ) - vec2( -0.35, 0.25 ) );
        colour += WHITE * uLow.w * 0.14 * shine * smoothstep( 0.62, 0.56, sheet.x ) * smoothstep( 0.30, 0.25, sheet.y ) * step( 0.0, r.y );
        if ( uSoaks > 0.5 ) {
          // Through the drop one sees the stone under it, larger than it is. In the air, the floor upside down.
          vec3 ray = vDrop.w < 0.0 ? out_ : in_;
          float fall = ( vWorld.y - uUnder.y ) / max( - ray.y, 0.03 );
          vec2 to = vWorld.xz + ray.xz * fall;
          vec3 stone = textureLod( uStone, to * uLies.xz + uLies.yw, 1.0 ).rgb;
          stone *= 0.5 * ( 0.62 + 0.55 * dot( stone, vec3( 0.333 ) ) );
          stone *= 0.3 + 1.6 * smoothstep( 0.05, 0.36, textureLod( uStone, ( to * uLies.xz + uLies.yw ) * 6.7 + 0.37, 0.5 ).g );
          // The lamp's light comes together on the far side, under the skin.
          vec2 q = ( to - vDrop.xy ) / vDrop.z, along = - normalize( way.xz );
          float side = dot( q, vec2( - along.y, along.x ) ), deep = dot( q, along );
          // All of it that meets the drop arrives there, so the far half is brighter than the open floor and the near half dark.
          float bow = deep - 0.86 + 0.5 * side * side;
          float focus = vDrop.w < 0.0 ? 0.16 : 0.05 + 0.75 * smoothstep( -0.3, 0.9, deep ) * exp( - side * side * 2.2 ) + 4.2 * exp( - bow * bow * 60.0 - side * side * 2.6 );
          through = ray.y < - 0.03 ? stone * ( uPower * ( 0.5 + 1.6 * lens_ ) + here * focus ) : vec3( 0.0 );
          // What comes out towards the eye, straight from the lamp.
          through += WHITE * here * 0.9 * exp( ( dot( out_, way ) - 1.0 ) / 0.012 );
        }
        colour += through * ( 1.0 - shine );`,
    ],
  );
}

/** Bare concrete drinks the water. Every drop leaves a dark patch with a ragged edge, which dries later. */
const damp = { uDrops: { value: Array.from({ length: drops.count }, (_, i) => new Vector4().fromBufferAttribute(drops, i)) }, uDamp: { value: new Vector3(-1, 1, 0) } };
const top = slabTop.material;
Object.assign(top.uniforms, damp, lamp);
patch(
  top,
  "fragmentShader",
  [
    "uniform sampler2D uOpen;",
    /* glsl */ `uniform sampler2D uOpen;
      uniform vec4 uDrops[ ${drops.count} ];
      /** Seconds of rain, how dry the slab is, and whether it drinks at all. */
      uniform vec3 uDamp;
      vec2 damp( vec2 p ) {
        if ( uDamp.z < 0.5 ) return vec2( 0.0 );
        float ragged = texture2D( uResin, p * 2.1 ).r + 0.55 * texture2D( uResin, p * 8.3 ).g + 0.3 * texture2D( uResin, p * 23.0 ).r - 0.92;
        vec2 most = vec2( 0.0 );
        for ( int i = 0; i < ${drops.count}; i ++ ) {
          vec4 drop = uDrops[ i ];
          float age = uDamp.x - 0.32 - drop.w * 1.38;
          if ( age < 0.0 || drop.z < 0.001 ) continue;
          float reach = drop.z * ( 0.9 + 3.0 * ( 1.0 - exp( - age * 1.3 ) ) );
          float off = length( p - drop.xy ) / reach + ragged * 0.75;
          most.x = max( most.x, 1.0 - smoothstep( 0.86, 1.04, off ) );
          most.y = max( most.y, ( 1.0 - smoothstep( 0.4, 0.95, off ) ) * exp( - age * 1.7 ) );
        }
        return most * clamp( ( 1.0 - uDamp.y ) * ( 1.9 - 1.4 * ragged ), 0.0, 1.0 );
      }
      ${lowLight}
      /** What standing drops do to low light: a shade behind each, and in it the light they gather. */
      float gathered( vec2 p, vec2 way ) {
        float light = 1.0;
        if ( uDamp.z < 0.5 ) return light;
        for ( int i = 0; i < ${drops.count}; i ++ ) {
          vec4 drop = uDrops[ i ];
          float age = uDamp.x - 0.32 - drop.w * 1.38;
          float left = 1.0 - smoothstep( 0.03, 0.4 + drop.z * 9.0, age );
          if ( age < 0.0 || drop.z < 0.001 || left < 0.02 ) continue;
          vec2 q = ( p - drop.xy ) / drop.z;
          float along = - dot( q, way ), across = dot( q, vec2( - way.y, way.x ) );
          float shade = smoothstep( 1.12, 0.78, abs( across ) ) * smoothstep( -0.3, 0.4, along ) * smoothstep( 0.9 + 3.4 * left, 0.6 + 1.2 * left, along );
          // Two bright lines run together behind it and then apart again.
          float open_ = 0.30 * abs( along - 2.1 ) + 0.03;
          float lines = exp( - ( abs( across ) - open_ ) * ( abs( across ) - open_ ) * 90.0 );
          float focus = ( lines + 0.45 * smoothstep( open_ + 0.06, open_ - 0.1, abs( across ) ) ) * smoothstep( 0.75, 1.0, along ) * exp( - max( along - 1.0, 0.0 ) * 0.9 );
          light = light * ( 1.0 - 0.86 * shade * smoothstep( 0.0, 0.3, left ) ) + 1.5 * focus * left;
        }
        return light;
      }`,
  ],
  // Up close, the sand in it shows as well.
  ["vec2 slope = read( uDetail, vUv ).rg * 2.0 - 1.0;", /* glsl */ `vec2 sand = read( uDetail, vUv * 6.7 + 0.37 ).rg * 2.0 - 1.0;
      base *= 0.84 + 0.32 * smoothstep( 0.06, 0.42, read( uColour, vUv * 6.7 + 0.37 ).g );
      vec2 slope = read( uDetail, vUv ).rg * 2.0 - 1.0 + sand * 0.45;`],
  ["vec3 colour = base * ( 1.0 - 0.42 * wet )", "vec2 soaked = damp( p.xz );\nbase *= 1.0 - 0.62 * soaked.x;\nwet = max( wet, soaked.y );\nvec3 colour = base * ( 1.0 - 0.42 * wet )"],
  [
    "vec3 r = reflect( -v, n );",
    /* glsl */ `vec3 way;
        float here = beam( p, way ) * gathered( p.xz, normalize( way.xz ) );
        colour += WHITE * here * wet * 0.9 * pow( max( dot( n, normalize( way + v ) ), 0.0 ), 120.0 );
        vec3 r = reflect( -v, n );`,
  ],
  [
    "// The slab stands on a dark floor, so its foot loses light.",
    /* glsl */ `if ( uLow.w > 0.0 ) {
        vec3 way;
        float here = beam( p, way ) * gathered( p.xz, normalize( way.xz ) );
        // Light that only grazes the stone shows every grain.
        vec3 rough = normalize( vec3( n.x * 1.9, n.y, n.z * 1.9 ) );
        colour += base * WHITE * here * ( max( dot( rough, way ), 0.0 ) + 0.10 * pow( max( dot( rough, normalize( way + v ) ), 0.0 ), 6.0 ) );
      }
      // The slab stands on a dark floor, so its foot loses light.`,
  ],
);

// ---------------------------------------------------------------- quartz
/** On the site only the grains on the open step are solid. Here the whole bed is, near the front corner. */
const { tile, shapes, grains } = settled as unknown as { tile: number; shapes: number[][][]; grains: number[][] };
/** This height in the heap lies level with the bed, as in model.py: of the grains that show, a third lie lower. */
const LEVEL = 0.00727;
/** A crushed grain from its faces, each a direction and its distance from the middle. */
function crystal(faces: number[][]) {
  const planes = faces.map(([x, y, z, far]) => ({ n: new Vector3(x, y, z), far: far! }));
  const corners: Vector3[] = [];
  planes.forEach((a, i) =>
    planes.slice(i + 1).forEach((b, j) =>
      planes.slice(i + j + 2).forEach((c) => {
        const [bc, ca, ab] = [b.n.clone().cross(c.n), c.n.clone().cross(a.n), a.n.clone().cross(b.n)];
        const volume = a.n.dot(bc);
        if (Math.abs(volume) < 1e-6) return;
        const corner = bc.multiplyScalar(a.far).add(ca.multiplyScalar(b.far)).add(ab.multiplyScalar(c.far)).divideScalar(volume);
        if (planes.every(({ n, far }) => n.dot(corner) < far + 1e-5)) corners.push(corner);
      }),
    ),
  );
  const geometry = new ConvexGeometry(corners);
  const [points, normals] = [geometry.getAttribute("position"), geometry.getAttribute("normal")];
  const way = new Vector3();
  for (let i = 0; i < points.count; i++) {
    way.fromBufferAttribute(points as BufferAttribute, i).normalize();
    normals.setXYZ(i, way.x, way.y, way.z);
  }
  return geometry;
}
const holder = floor.parts.coating.group.children.find((child) => child.children.some((mesh) => mesh instanceof InstancedMesh))!;
const sparkle = (holder.children[0] as InstancedMesh).material as ShaderMaterial;
holder.clear();
shapes.forEach((faces, shape) => {
  const places: Matrix4[] = [];
  for (const [kind, r, x, y, z, ...turn] of grains as [number, number, number, number, number, ...number[]][]) {
    if (kind !== shape) continue;
    for (let tx = -2; tx <= 2; tx++)
      for (let tz = -2; tz <= 2; tz++) {
        const [px, pz] = [x + tx * tile, z + tz * tile];
        const inside = Math.min((HALF.x + HALF.z - 1.145 - px - pz) * Math.SQRT1_2, HALF.x - px, HALF.z - pz);
        if (inside < r * 0.6 || px < -0.35 || pz < -0.45) continue;
        places.push(new Matrix4().compose(new Vector3(px, coat.bed + y - LEVEL, pz), new Quaternion(...(turn as [number, number, number, number])), new Vector3(r, r, r)));
      }
  }
  const mesh = new InstancedMesh(crystal(faces), sparkle, places.length);
  places.forEach((place, i) => mesh.setMatrixAt(i, place));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  holder.add(mesh);
});

// ---------------------------------------------------------------- one moment
const share = (x: number, from: number, to: number) => MathUtils.clamp((x - from) / (to - from), 0, 1);
/** A lamp flickers twice before it burns, and goes out at once. */
const flicker = [
  [0, 0.75],
  [0.05, 0.1],
  [0.17, 0.5],
  [0.22, 0.06],
  [0.36, 0.8],
] as const;
function burning(seconds: number, { on, off }: { on: number; off: number }) {
  const age = seconds - on;
  if (age < 0) return 0;
  const glow = seconds > off ? Math.exp(-(seconds - off) * 16) : 1;
  if (age > 0.36) return glow * MathUtils.lerp(0.8, 1, share(age, 0.36, 1.1));
  return flicker.findLast(([from]) => age >= from)![1] * glow;
}

const target = new Vector3();
/** Sets everything to one moment. It follows from the time alone, so any part of the film can be drawn first. */
function pose(seconds: number) {
  const { camera: eye, light, work } = at(seconds);
  const front = (done: number) => (done >= 1 ? fronts.set : MathUtils.lerp(fronts.dry, fronts.done, done));
  const [, [primer], [resin, quartz, bed, gloss], [topcoat]] = floor.pours("coating") as { value: number }[][] as [unknown, [{ value: number }], [{ value: number }, { value: number }, { value: number }, { value: number }], [{ value: number }]];
  primer.value = front(work.primer);
  resin.value = front(work.resin);
  quartz.value = front(work.quartz);
  bed.value = front(work.bed);
  gloss.value = front(work.gloss);
  topcoat.value = front(work.top);
  floor.arrange(work.apart);
  floor.parts.base.focus.uScan.value = light.laser > 0 && light.laser < 1 ? MathUtils.lerp(-1.75, 1.75, light.laser) : -9;

  const rain = rains.findLast(({ from }) => seconds >= from);
  const falling = rain && seconds < rain.until;
  const wet = falling ? (seconds - rain.from) * rain.rate : -1;
  floor.drops.group.visible = Boolean(falling);
  for (const { material } of water) material.uniforms.uWet!.value.set(wet, 1);
  soaks.value = rain?.soaks ? 1 : 0;
  // What drinks does not mirror.
  water[1]!.visible = !rain?.soaks;
  damp.uDamp.value.set(wet, work.dry, rain?.soaks ? 1 : 0);
  if (rain?.soaks) floor.drops.lie(cuts.base, floor.parts.base.setup.tall, 1);

  const view = { ...eye, dist: eye.dist * (upright ? BACK : 1) };
  stand(camera, view);
  camera.updateMatrixWorld();
  const turn = eye.az + light.lamp;
  floor.shared.uRig.value.set(Math.cos(turn), Math.sin(turn));
  floor.shared.uPower.value = light.power;
  lamp.uLow.value.set(spot.x + low.x, floor.parts.base.setup.tall + low.y, spot.z + low.z, 34 * light.low * burning(seconds, low));
  floor.shared.uTubes.value.set(...(lamps.map((lamp) => burning(seconds, lamp)) as [number, number, number, number]));
  optics.distance = Math.max(camera.position.distanceTo(target.set(eye.x, eye.y, eye.z)) - eye.near * CLOSER, 0.2);
  optics.aperture = (0.0042 * eye.open * (7.9 / eye.dist) ** 0.65) / (camera.view?.width ?? 1);
}

/** Draws the frame that starts at `seconds`. Its light is gathered in many exposures while the shutter is open. */
function frame(seconds: number, rate: number, exposures: number) {
  const open = SHUTTER / rate;
  const ahead = (taken = -1) => {
    floor.exposure(taken + 1);
    floor.ahead(gl, scene, camera, lens.shot.width, lens.shot.height);
  };
  pose(seconds + open / 2);
  ahead();
  lens.render(scene, camera, optics, seconds);
  for (let i = 0; i < exposures && exposures > 1; i++) {
    pose(seconds + (open * (i + 0.5)) / exposures);
    lens.refine(scene, camera, optics, seconds, ahead);
  }
  dust.render(gl, camera, optics, lens.shot.depthTexture, lens.side, seconds, 0.8);
}

const pixels = new Uint8Array(width * height * 4);
/** The same, and hands the pixels to render.mjs. */
async function shoot(seconds: number, rate: number, exposures: number) {
  frame(seconds, rate, exposures);
  const context = gl.getContext();
  context.readPixels(0, 0, width, height, context.RGBA, context.UNSIGNED_BYTE, pixels);
  await fetch("/frame", { method: "POST", body: pixels });
}

/** What makes a sound, and when. For sound.py. */
const landings = Array.from({ length: drops.count }, (_, i) => new Vector4().fromBufferAttribute(drops, i)).filter(({ z }) => z > 0);
const cues = {
  length: LENGTH,
  lamps,
  drops: rains.flatMap(({ from, rate, soaks }) => landings.map(({ x, y, z, w }) => ({ at: from + (0.32 + w * 1.38) / rate, x, z: y, size: z, soaks }))),
  frames: Array.from({ length: LENGTH * 30 + 1 }, (_, i) => {
    const { light, work, camera: eye } = at(i / 30);
    return { laser: light.laser, ...work, dist: eye.dist };
  }),
};

const info = gl.getContext().getExtension("WEBGL_debug_renderer_info");
const card = info ? String(gl.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL)) : "unknown";
/** Fills the picture with a part of it: left and top edge and width, as shares of the whole. */
function magnify(left: number, top: number, wide: number) {
  camera.setViewOffset(1, 1, left, top, wide, wide);
}
Object.assign(window, { frame, shoot, cues, card, at, magnify });
