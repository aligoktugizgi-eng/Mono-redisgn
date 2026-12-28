import {
  AddEquation,
  CustomBlending,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  MathUtils,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector2,
  Vector4,
} from "three";
import { expose } from "../lens";
import type { Shared } from "./materials";
import { course, studio } from "./studio";

/** How many drops, and the smallest and largest radius in metres. Most are small, as when water is sprayed. */
const spray = { count: 96, small: 0.006, large: 0.043 };
/** Seconds: how long a drop falls, how long it takes until all have landed, and the wait until the first one. */
const rain = { fall: 0.32, lasts: 1.7, wait: 0.75 };
/** The half circle a drop is turned from ends below its widest place: on a sealed surface, water pulls itself together. */
const FOOT = 1.86;

/**
 * Water on a sealed surface. It cannot soak in, so it stands in beads. Each one mirrors the lamps on its
 * back and gathers their light at its front foot, as a small lens does. The coat below mirrors them in turn.
 */
export class Drops {
  readonly group = new Group();
  private readonly geometry: InstancedBufferGeometry;
  private readonly materials: ShaderMaterial[];
  private readonly wet = { value: new Vector2(-1, 0) };
  /** The surface they stand on: corner cut, height, growth. */
  private readonly under = { value: new Vector4(1.5, 0, 1, 0) };
  private time = 0;
  private left = 0;
  private falls = false;

  /** `room` tells how far a place lies inside the outline of the layer. */
  constructor(shared: Shared, half: { x: number; z: number }, room: (x: number, z: number) => number) {
    this.geometry = bead(20, 10);
    this.geometry.setAttribute("drop", new InstancedBufferAttribute(scatter(half, room), 4));
    const uniforms = { ...shared, uWet: this.wet, uUnder: this.under };
    this.materials = [water(uniforms, false), water(uniforms, true)];
    this.materials.forEach((material, i) => {
      const mesh = new Mesh(this.geometry, material);
      mesh.frustumCulled = false;
      // Mirror images lie on the coat, so they are drawn after it.
      mesh.renderOrder = i * 8;
      this.group.add(mesh);
    });
    this.group.visible = false;
  }

  /** Lets a few drops fall. Without `slowly` they stand there at once. */
  pour(slowly: boolean) {
    if (!this.falls && this.left < 0.05) this.time = -rain.wait;
    if (!slowly) this.time = 9;
    this.falls = true;
  }

  dry(slowly: boolean) {
    this.falls = false;
    if (!slowly) this.left = 0;
  }

  /** The surface they stand on: how much of its corner is cut away, its height, and how much it has grown. */
  lie(cut: number, y: number, width: number) {
    this.under.value.set(cut, y, width, 0);
  }

  /** Moves on by a frame. True while anything falls, swings or dries. */
  step(seconds: number) {
    const { falls } = this;
    if (falls) this.time = Math.min(this.time + seconds, 9);
    this.left = falls ? 1 : MathUtils.damp(this.left, 0, 7, seconds);
    if (this.left < 0.02) this.left = 0;
    this.wet.value.set(this.time, this.left);
    this.group.visible = this.left > 0 && this.time > 0;
    return falls ? this.time < rain.lasts + 1 : this.left > 0;
  }

  dispose() {
    this.geometry.dispose();
    this.materials.forEach((material) => material.dispose());
  }
}

/** The drops, or their mirror images in the coat they stand on. */
const water = (uniforms: Record<string, { value: unknown }>, mirrored: boolean) =>
  new ShaderMaterial({
    defines: { RAKED: "", ABOVE: 0, ...(mirrored && { MIRRORED: 1 }) },
    uniforms,
    vertexShader: /* glsl */ `
      /** Place on the layer, radius, and a number of its own. */
      attribute vec4 drop;
      /** Seconds since the first one began to fall, and how much of them is left. */
      uniform vec2 uWet;
      uniform vec4 uUnder;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vHigh;
      varying vec2 vPlace;
      void main() {
        float size = drop.z;
        float age = uWet.x - ${rain.fall} - drop.w * ${(rain.lasts - rain.fall).toFixed(2)};
        float air = clamp( - age / ${rain.fall}, 0.0, 1.0 );
        // Large drops are flatter. A landing drop spreads, and swings a few times until it stands.
        float rest = mix( 0.82, 0.52, smoothstep( ${spray.small}, ${spray.large}, size ) );
        float swing = age > 0.0 ? exp( - age * 6.5 ) * cos( age * ( 30.0 + 14.0 * drop.w ) ) : 0.0;
        float tall = age > 0.0 ? rest * ( 1.0 - 0.5 * swing ) : 1.0 + 2.2 * ( 1.0 - air );
        float wide = age > 0.0 ? sqrt( rest / tall ) : 0.62;
        float turn = atan( position.z, position.x );
        wide *= 1.0 + 0.05 * sin( 2.0 * turn + drop.w * 40.0 ) + 0.03 * sin( 3.0 * turn + drop.w * 90.0 );
        vec3 p = vec3( position.x * wide, position.y * tall, position.z * wide ) * size * uWet.y * step( air, 0.999 );
        p.y += 0.9 * ( 1.0 - ( 1.0 - air ) * ( 1.0 - air ) );
        vWorld = vec3( ( p.x + drop.x ) * uUnder.z, uUnder.y + p.y, ( p.z + drop.y ) * uUnder.z );
        vNormal = normalize( normal / vec3( wide, tall, wide ) );
        vHigh = position.y;
        vec3 at = vWorld;
        #ifdef MIRRORED
          // Drawn where the line of sight to the mirror image crosses the surface.
          vec3 image = vec3( vWorld.x, 2.0 * uUnder.y - vWorld.y, vWorld.z );
          float over = max( cameraPosition.y - uUnder.y, 0.001 );
          at = mix( cameraPosition, image, over / max( cameraPosition.y - image.y, 0.001 ) );
          at.y += 0.0004;
        #endif
        vPlace = at.xz / uUnder.z;
        gl_Position = projectionMatrix * viewMatrix * vec4( at, 1.0 );
      }`,
    fragmentShader: /* glsl */ `
      ${course}
      ${studio}
      uniform vec4 uUnder;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vHigh;
      varying vec2 vPlace;
      /** Where the long lights and the daylight at the end of the hall come from, as the rig sees them. */
      const vec3 BEHIND = vec3( 0.0, 0.5812, -0.8137 );
      void main() {
        vec3 n = normalize( vNormal );
        vec3 eye = cameraPosition;
        #ifdef MIRRORED
          if ( inset( vPlace, uUnder.x ) < 0.0 || eye.y < uUnder.y ) discard;
          eye.y = 2.0 * uUnder.y - eye.y;
        #endif
        vec3 v = normalize( eye - vWorld );
        float facing = dot( n, v );
        #ifdef MIRRORED
          if ( facing < 0.0 ) discard;
        #endif
        facing = max( facing, 0.0 );
        vec3 bx = dFdx( n ), by = dFdy( n );
        float rough = sqrt( sqrt( 1e-6 + min( ( dot( bx, bx ) + dot( by, by ) ) * 0.25, 0.16 ) ) );
        float shine = fresnel( 0.02, facing );
        vec3 r = reflect( -v, n );
        vec3 colour = seen( vWorld, r, rough, 1.0 );
        if ( uHand.w > 0.0 ) {
          // The small lamp of the hand, mirrored in every drop it comes near.
          vec3 way = uHand.xyz - toRig( vWorld );
          float far = length( way );
          float wide = 0.09 / far + rough * rough;
          float off = 2.0 - 2.0 * dot( toRig( r ), way / far );
          colour += WHITE * uHand.w * 30.0 * exp( - off * off / ( wide * wide * wide * wide ) );
        }
        colour *= shine;
        // Light bends on its way in and once more on its way out, so the drop shows the hall upside down.
        vec3 in_ = refract( -v, n, 0.752 );
        vec3 out_ = normalize( in_ + ( in_ + v ) * 0.9 );
        vec3 through = hall( vWorld, vec3( out_.x, abs( out_.y ) + 0.02, out_.z ), 0.2, 1.0 ) * ( out_.y < 0.0 ? 0.10 : 0.45 );
        float lens_ = smoothstep( 0.42, 0.98, dot( toRig( n ), - BEHIND ) );
        through += WHITE * lens_ * lens_ * 0.85 * dot( uTubes, vec4( 0.25 ) ) * uPower;
        colour += through * ( 1.0 - shine );
        // Its foot stands in its own shade.
        colour *= smoothstep( 0.0, 0.2, vHigh );
        gl_FragColor = vec4( colour, 1.0 );
        #ifdef MIRRORED
          vec3 down = normalize( cameraPosition - vec3( vPlace.x, uUnder.y, vPlace.y ) );
          gl_FragColor = vec4( colour * fresnel( 0.04, max( down.y, 0.0 ) ), 0.92 );
        #endif
        ${expose}
      }`,
    ...(mirrored && {
      transparent: true,
      depthWrite: false,
      side: 2,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    }),
  });

/** A bead of radius 1 with its foot on the ground. */
export function bead(around: number, down: number) {
  const points: number[] = [];
  const normals: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= down; i++) {
    const low = (i / down) * FOOT;
    for (let k = 0; k <= around; k++) {
      const turn = (k / around) * Math.PI * 2;
      const [x, y, z] = [Math.sin(low) * Math.cos(turn), Math.cos(low), Math.sin(low) * Math.sin(turn)];
      points.push(x, y - Math.cos(FOOT), z);
      normals.push(x, y, z);
      if (i === down || k === around) continue;
      const a = i * (around + 1) + k;
      const b = a + around + 1;
      faces.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setIndex(faces);
  geometry.instanceCount = spray.count;
  return geometry;
}

/** Places drops that do not touch each other. More of them lie near the cut corner, where the camera looks. */
function scatter(half: { x: number; z: number }, room: (x: number, z: number) => number) {
  // The same numbers every time, so the picture is always the one that was chosen.
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const drops: [number, number, number, number][] = [];
  for (let tries = 0; drops.length < spray.count && tries < 9000; tries++) {
    // The large ones find their places first.
    const size = spray.small + (spray.large - spray.small) * random() ** 3 * (1 - (0.75 * drops.length) / spray.count);
    const x = (random() * 2 - 1) * half.x;
    const z = (random() * 2 - 1) * half.z;
    const inside = room(x, z);
    if (inside < size * 1.6 || random() > 0.12 + Math.exp(-inside * 3)) continue;
    if (drops.some(([a, b, r]) => Math.hypot(a - x, b - z) < (r + size) * 1.35)) continue;
    drops.push([x, z, size, random()]);
  }
  while (drops.length < spray.count) drops.push([0, 0, 0, 1]);
  return new Float32Array(drops.flat());
}
