import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  type IUniform,
  type Texture,
} from "three";
import { expose, pass } from "../lens";

/** Jet black with a trace of navy: this much of every colour stays, the light keeps its strength. */
const KEEP = 0.35;
const quiet = (color: Color, power: number) => {
  const grey = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722;
  return color.clone().lerp(new Color(grey, grey, grey), 1 - KEEP).multiplyScalar(power);
};

/** The lights of the aisle, in metres, as in assets/hero/scene.py. */
export const lamps = { count: 12, first: 1.2, gap: 5.6, height: 13.6, width: 0.3, length: 4.2, light: quiet(new Color(0.62, 0.82, 1), 95) };
export const door = { distance: 72.8, height: 4.2, width: 1.7, light: quiet(new Color(0.45, 0.72, 1), 2.2) };
/** The hall as it ends on the contact page: the racks stop at a post, and across a gap is a wall with the dock door. */
export const dock = { distance: 19.1, racks: 12.56, lamps: 3, height: 3.7, width: 2.8, light: quiet(new Color(0.58, 0.8, 1), 2.6) };

/** Shared by everything in the hall, so one change reaches all of it. */
export const createHallUniforms = () => ({
  /** Levelling laser: where it stands along the aisle, and its strength. */
  uLaser: { value: new Vector2(2, 0) },
  /** Rising light: how far it has come along the aisle, brightness ahead of it, swell as it passes. */
  uWave: { value: new Vector3(20, 0.72, 0) },
  /** Haze: light scattered back and light lost, per metre. */
  uAir: { value: new Vector2(0.00017, 0.0065) },
  uLampLight: { value: lamps.light },
  /** Haze scatters the cool part of the light more, so distance turns to navy. */
  uHaze: { value: new Color(0.8, 0.95, 1.2) },
  /** 1 while the mirror image for the floor is drawn. */
  uMirrored: { value: 0 },
  uTime: { value: 0 },
  /** Dock door: where its wall stands, half its width, how far up it is, and the daylight behind it. */
  uGate: { value: new Vector3(-dock.distance, dock.width / 2, 0) },
  uDay: { value: dock.light },
});
export type HallUniforms = ReturnType<typeof createHallUniforms>;

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4( position, 1.0 );
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const hall = /* glsl */ `
  #define LAMP_HEIGHT ${lamps.height.toFixed(1)}
  uniform vec2 uLaser;
  uniform vec3 uWave;
  uniform vec2 uAir;
  uniform vec3 uLampLight;
  uniform vec3 uHaze;
  uniform float uMirrored;
  uniform float uTime;
  varying vec3 vWorld;

  /** Brightness of the lamps at this place along the aisle. */
  float lit( float z ) {
    float past = z - uWave.x;
    return mix( uWave.y, 1.0, smoothstep( -6.0, 4.0, past ) ) + uWave.z * exp( - past * past * 0.08 );
  }

  /** The levelling laser: a thin vertical plane of light across the aisle. */
  vec3 laserLight( vec3 world ) {
    // Surfaces parallel to the laser plane are never crossed by it.
    vec3 normal = normalize( cross( dFdx( world ), dFdy( world ) ) );
    float facing = 1.0 - smoothstep( 0.6, 0.95, abs( normal.z ) );
    float d = abs( world.z - uLaser.x );
    float w = max( fwidth( world.z ) * 1.1, 0.006 );
    return vec3( 0.36, 0.38, 0.42 ) * uLaser.y * facing * ( exp( - d * d / ( w * w ) ) * 3.0 + exp( - d * 7.0 ) * 0.05 );
  }

  /**
   * Light the lamps send into the air between two points. They hang in a long line down the aisle, so
   * their light fades as height / distance squared, and the sum along a straight path has an exact answer:
   * the logarithm of a complex number, with the height below the lamps as its real part.
   */
  float airlight( vec3 from, vec3 to ) {
    vec2 a = vec2( max( LAMP_HEIGHT - abs( from.y ), 0.3 ), from.x );
    vec2 b = vec2( max( LAMP_HEIGHT - abs( to.y ), 0.3 ), to.x );
    vec2 d = b - a;
    float n = dot( a, a );
    float m = dot( d, d );
    vec2 q = vec2( dot( a, b ), b.y * a.x - b.x * a.y ) / n;
    float mean = m > n * 1e-5 ? ( 0.5 * log( dot( q, q ) ) * d.x + atan( q.y, q.x ) * d.y ) / m : a.x / n;
    return mean * distance( from, to );
  }

  #ifdef DOCK
    uniform vec3 uGate;
    uniform vec3 uDay;
    vec3 upright( vec3 at ) { return vec3( at.x, abs( at.y ), at.z ); }

    /** Daylight that falls on a surface, from three patches of the opening. */
    vec3 daylight( vec3 at, vec3 normal ) {
      float sum = 0.0;
      for ( int i = 0; i < 3; i ++ ) {
        vec3 to = vec3( 0.0, uGate.z * ( float( i ) + 0.5 ) / 3.0, uGate.x ) - at;
        float d = dot( to, to ) + 0.4;
        sum += max( dot( to, normal ), 0.0 ) * max( - to.z, 0.0 ) / ( d * d );
      }
      return uDay * sum * uGate.y * uGate.z / 1.5;
    }

    /** The opening as a surface mirrors it, softer the rougher and the further away it is. */
    vec3 shine( vec3 at, vec3 way, vec3 normal, float rough ) {
      vec3 on = reflect( way, normal );
      if ( on.z > - 0.02 ) return vec3( 0.0 );
      float far = ( uGate.x - at.z ) / on.z;
      vec2 hit = at.xy + on.xy * far;
      float soft = rough * far + 0.02;
      vec2 inside = vec2( uGate.y - abs( hit.x ), uGate.z * 0.5 - abs( hit.y - uGate.z * 0.5 ) );
      vec2 share = smoothstep( - soft, soft, inside ) * min( vec2( uGate.y, uGate.z * 0.5 ) / soft, 1.0 );
      return uDay * share.x * share.y * ( 0.04 + 0.96 * pow( 1.0 - max( dot( on, normal ), 0.0 ), 5.0 ) );
    }

    /** Light the opening sends into the air between two points. The sum along a straight path is exact for a small patch. */
    float glow( vec3 from, vec3 to ) {
      vec3 v = to - from;
      vec3 q = from - vec3( 0.0, uGate.z * 0.5, uGate.x );
      float a = dot( v, v );
      float b = dot( q, v );
      float c = dot( q, q ) + 0.25 + 0.25 * uGate.z * uGate.z;
      float ends = ( q.z * ( a + b ) - v.z * ( b + c ) ) / sqrt( a + 2.0 * b + c ) - ( q.z * b - v.z * c ) / sqrt( c );
      // Haze throws most of the light on in the direction it came from: brightest where the eye looks into it.
      float into = max( dot( v, - q ), 0.0 ) / sqrt( a * dot( q, q ) + 1e-6 );
      return ends * sqrt( a ) / max( a * c - b * b, 1e-5 ) * uGate.y * uGate.z * 2.0 * ( 0.35 + 2.6 * pow( into, 14.0 ) );
    }
  #endif

  /** What is left of some light on its way to the eye, and what the haze adds. */
  vec3 air( vec3 light, vec3 to ) {
    vec3 from = cameraPosition;
    // The floor adds the haze in front of itself. Its mirror image starts where the view meets the floor.
    if ( uMirrored > 0.5 ) from = mix( from, to, from.y / ( from.y - to.y ) );
    float far = max( distance( from, to ), 0.01 );
    float clear = exp( - far * uAir.y );
    float haze = airlight( from, to ) * ( 1.0 - clear ) / ( far * uAir.y ) * lit( mix( from.z, to.z, 0.4 ) );
    vec3 added = uLampLight * uHaze * uAir.x * haze;
    #ifdef DOCK
      added += uDay * uHaze * 0.0018 * glow( upright( from ), upright( to ) );
    #endif
    return light * clear + added;
  }
`;

const finish = /* glsl */ `if ( uMirrored < 0.5 ) { ${expose} }`;

export type Defines = Record<string, number>;

/** Lamps and the lit doorway. */
export function createLightMaterial(shared: HallUniforms, light: Color, follows: boolean, defines: Defines = {}) {
  return new ShaderMaterial({
    defines,
    uniforms: { ...shared, uLight: { value: light } },
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight;
      ${hall}
      void main() {
        gl_FragColor = vec4( air( uLight${follows ? " * lit( vWorld.z )" : ""}, vWorld ), 1.0 );
        ${finish}
      }`,
  });
}

const strokes = /* glsl */ `
  /** Share of a pixel that a line of this width covers, at this distance from its middle. */
  float line( float d, float width, float pixel ) {
    return clamp( ( width + pixel ) * 0.5 / pixel - abs( d ) / pixel, 0.0, 1.0 ) * min( width / pixel, 1.0 );
  }
  /** Distance from the nearest of many places, one every so many metres. */
  float every( float at, float step_ ) { return ( fract( at / step_ + 0.5 ) - 0.5 ) * step_; }
`;

/** The racking, in metres, as in assets/hero/scene.py: distance of the front posts, bay, level, and pallet spacing. */
const goods = /* glsl */ `
  float chance( vec3 p ) { return fract( sin( dot( p, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }
  ${strokes}

  /** What the bake is too coarse for: cartons, stretch film, punched posts, labels. Lightens or darkens it. */
  float detail( vec3 world, vec3 normal ) {
    float side = abs( world.x );
    float along = 1.5 - world.z;
    float bay = floor( along / 2.8 );
    float level = floor( world.y / 1.75 );
    float place = floor( ( along - bay * 2.8 - 0.05 ) / 0.9 );
    bool facing = abs( normal.x ) > 0.7;
    vec2 pixel = max( vec2( facing ? fwidth( along ) : fwidth( side ), fwidth( world.y ) ), 1e-4 );

    // Posts. The front ones have two rows of slots for hooking in the beams.
    float post = abs( every( along, 2.8 ) );
    if ( post < 0.05 ) {
      if ( ! facing || side > 1.312 ) return 1.0;
      return 1.0 - 0.75 * line( post - 0.02, 0.013, pixel.x ) * line( every( world.y, 0.05 ), 0.024, pixel.y );
    }
    float above = world.y - level * 1.75;
    // Beams: a step in the profile and a location label under each pallet.
    if ( side < 1.36 ) {
      if ( ! facing || above > 0.13 ) return 1.0;
      float across = along - bay * 2.8 - 0.5 - place * 0.9;
      float label = line( across, 0.13, pixel.x ) * line( above - 0.055, 0.05, pixel.y );
      float print = 0.45 * line( every( across, 0.012 ), 0.005, pixel.x ) * line( above - 0.06, 0.03, pixel.y );
      return ( 1.0 - 0.3 * line( above - 0.083, 0.012, pixel.y ) ) * mix( 1.0, 2.6 * ( 1.0 - print ), label );
    }
    if ( above < 0.243 || abs( normal.y ) > 0.7 || side > 2.45 ) return 1.0;

    vec3 id = vec3( bay * 3.0 + place, level, world.x > 0.0 ? 1.0 : 2.0 );
    float kind = chance( id );
    vec2 at = vec2( facing ? along - bay * 2.8 - 0.11 - place * 0.9 : side - 1.4, above - 0.24 );
    if ( kind < 0.62 ) {
      // Cartons, two or three abreast, each with its own shade and a strip of tape.
      vec2 size = vec2( facing ? ( kind < 0.3 ? 0.39 : 0.26 ) : 0.333, mix( 0.24, 0.38, fract( kind * 17.0 ) ) );
      vec2 box = floor( at / size );
      vec2 d = at - ( box + 0.5 ) * size;
      float shade = 0.86 + 0.26 * chance( vec3( box, kind * 91.0 ) );
      float seam = max( line( abs( d.x ) - size.x * 0.5, 0.012, pixel.x ), line( abs( d.y ) - size.y * 0.5, 0.012, pixel.y ) );
      float tape = line( d.y, 0.05, pixel.y ) * 0.14 * step( 0.5, fract( kind * 7.0 ) );
      float note = step( 0.8, chance( vec3( box + 3.7, kind * 37.0 ) ) ) * line( d.x - size.x * 0.22, 0.09, pixel.x ) * line( d.y + size.y * 0.2, 0.06, pixel.y );
      return shade * ( 1.0 - 0.62 * seam ) * ( 1.0 + tape ) * ( 1.0 + note * 1.3 );
    }
    if ( kind < 0.9 ) {
      // Stretch film: taut bands that catch the light at different angles.
      float band = above * 21.0 + at.x * ( fract( kind * 13.0 ) - 0.5 ) * 14.0;
      float fine = above * 83.0 + at.x * ( fract( kind * 29.0 ) - 0.5 ) * 30.0;
      float wide = chance( vec3( floor( band ), id.xy ) );
      wide = mix( wide, chance( vec3( floor( band ) + 1.0, id.xy ) ), smoothstep( 0.0, 1.0, fract( band ) ) );
      float thin = chance( vec3( floor( fine ), id.yx ) );
      thin = mix( thin, chance( vec3( floor( fine ) + 1.0, id.yx ) ), smoothstep( 0.0, 1.0, fract( fine ) ) );
      float seen = smoothstep( 0.03, 0.008, pixel.y );
      return 0.8 + 0.3 * wide * wide + ( thin * thin * thin * 0.8 - 0.1 ) * seen;
    }
    return 1.0;
  }
`;

/** Light is baked into the vertices, so the racking costs one unlit draw call. */
export function createBakedMaterial(shared: HallUniforms, defines: Defines = {}) {
  return new ShaderMaterial({
    side: DoubleSide,
    defines,
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      varying vec3 vLight;
      varying vec3 vWorld;
      void main() {
        vLight = color;
        vec4 world = modelMatrix * vec4( position, 1.0 );
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vLight;
      ${hall}
      ${goods}
      void main() {
        #ifdef DOCK
          // The racks end here. The ceiling goes on to the wall.
          if ( vWorld.z < ${(-dock.racks).toFixed(2)} && abs( vWorld.y ) < 13.0 ) discard;
        #endif
        // Blender bakes no view flatter than 0.2. Far down the aisle the racks are seen flatter still, and shine.
        vec3 normal = normalize( cross( dFdx( vWorld ), dFdy( vWorld ) ) );
        float facing = abs( dot( normal, normalize( cameraPosition - vWorld ) ) );
        float sheen = max( pow( 1.0 - facing, 5.0 ) - 0.33, 0.0 ) * ( 0.01 - vWorld.z * 0.0008 ) * step( 0.7, abs( normal.x ) );
        // Stored as sqrt( light / 8 ) to keep precision in the dark tones.
        vec3 light = vLight * vLight * 8.0 + vec3( 0.72, 1.05, 1.4 ) * sheen;
        light = mix( vec3( dot( light, vec3( 0.2126, 0.7152, 0.0722 ) ) ), light, ${KEEP} ) * lit( vWorld.z );
        #ifdef DOCK
          vec3 at = upright( vWorld );
          vec3 up = vec3( normal.x, uMirrored > 0.5 ? - normal.y : normal.y, normal.z );
          vec3 from = upright( cameraPosition );
          float steel = step( abs( vWorld.x ), 1.4 );
          light += daylight( at, up ) * 0.045 + shine( at, normalize( at - from ), up, mix( 0.2, 0.1, steel ) ) * mix( 0.2, 0.7, steel );
        #endif
        if ( uMirrored < 0.5 ) light *= detail( vWorld, normal );
        gl_FragColor = vec4( air( light + laserLight( vWorld ) * 0.6, vWorld ), 1.0 );
        ${finish}
      }`,
  });
}

/**
 * Polished resin. The lamps and the door are far brighter than the rest, so their reflections are
 * solved exactly: how many of the floor's micro facets face just the right way to show each light.
 * The racks around them come from a mirror image, softened a little.
 */
/**
 * What a polished floor makes of a mirror image: streaks, drawn out towards the viewer. The floor shows it
 * everywhere, so it is worked out once per frame in a small picture instead of again for every pixel.
 */
export function createSmear(mirror: Texture) {
  return pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uMirror;
    uniform float uHorizon;
    void main() {
      vec3 sum = vec3( 0.0 );
      float total = 0.0;
      float lod = log2( max( SPREAD * float( textureSize( uMirror, 0 ).y ) / float( TAPS ), 1.0 ) );
      for ( int i = 0; i < TAPS; i ++ ) {
        float t = ( float( i ) + 0.5 ) / float( TAPS ) * 2.0 - 1.0;
        float weight = ( 1.0 - t * t ) * ( 1.0 - t * t );
        sum += textureLod( uMirror, vec2( vUv.x, min( vUv.y + t * SPREAD, uHorizon ) ), lod ).rgb * weight;
        total += weight;
      }
      gl_FragColor = vec4( sum / total, 1.0 );
    }`,
    /** uHorizon is where a level look lands on the picture, from bottom to top. Nothing above it is mirrored. */
    { uMirror: { value: mirror }, uHorizon: { value: 0.5 } },
    { TAPS: 17, SPREAD: 0.069 },
  );
}

export function createFloorMaterial(shared: HallUniforms, mirror: Texture, defines: Defines = {}) {
  const exit = defines.DOCK ? dock : door;
  return new ShaderMaterial({
    defines: { LAMPS: lamps.count, ...defines },
    uniforms: {
      ...shared,
      uMirror: { value: mirror },
      uResolution: { value: new Vector2(1, 1) },
      uBase: { value: new Color(0.0045, 0.0051, 0.0063) },
      /** Distance of the first lamp, step to the next, half width, half length. */
      uLamps: { value: new Vector4(lamps.first, lamps.gap, lamps.width / 2, lamps.length / 2) },
      /** Distance, height, half width. */
      uDoor: { value: new Vector3(exit.distance, exit.height, exit.width / 2) },
      uDoorLight: { value: exit.light },
      /** How uneven the surface is: broad waves of the hand, fine skin of the resin. */
      uWaves: { value: new Vector2(0.005, 0.004) },
      /** How much lighter it looks where its stones show. */
      uStone: { value: 1.8 },
      uRough: { value: 0.125 },
      /** Up close: roughness of the cement and of the stones, as a multiple, how much of the light cement keeps, and how far stones lean. */
      uPolish: { value: new Vector4(1.2, 0.72, 0.6, 0.007) },
      /** Work on the floor: how far it has come along the aisle, how steep and how worn the old floor is, strength of the measuring lines. */
      uWork: { value: new Vector4(0, 0, 0, 0) },
    } satisfies Record<string, IUniform>,
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMirror;
      uniform vec2 uResolution;
      uniform vec3 uBase;
      uniform vec4 uLamps;
      uniform vec3 uDoor;
      uniform vec3 uDoorLight;
      uniform vec2 uWaves;
      uniform float uStone;
      uniform float uRough;
      uniform vec4 uPolish;
      ${hall}
      #ifdef UPKEEP
        uniform vec4 uWork;
        ${strokes}
      #endif

      float hash( vec2 p ) {
        p = fract( p * vec2( 123.34, 456.21 ) );
        p += dot( p, p + 45.32 );
        return fract( p.x * p.y );
      }
      /** Three even random numbers per cell, without a sine. */
      vec3 chance( vec2 p ) {
        vec3 q = fract( p.xyx * vec3( 0.1031, 0.1030, 0.0973 ) );
        q += dot( q, q.yxz + 33.33 );
        return fract( ( q.xxy + q.yzz ) * q.zyx );
      }
      /** Smooth noise: its height, and how steeply it rises along both axes. */
      vec3 noise( vec2 p ) {
        vec2 i = floor( p );
        vec2 f = fract( p );
        vec2 u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
        vec2 du = 30.0 * f * f * ( f * ( f - 2.0 ) + 1.0 );
        float a = hash( i );
        float b = hash( i + vec2( 1, 0 ) ) - a;
        float c = hash( i + vec2( 0, 1 ) ) - a;
        float d = hash( i + vec2( 1, 1 ) ) - a - b - c;
        return vec3( a + b * u.x + c * u.y + d * u.x * u.y, du * ( vec2( b, c ) + d * u.yx ) );
      }
      /**
       * Crushed stone, packed tightly in cement and cut open by the grinding.
       * Gives the colour under this point as a multiple of the average. cut says how it was ground: 1 on a stone and
       * 0 on cement, which way the face of that stone leans, and how hard it is.
       */
      vec3 aggregate( vec2 p, float blur, out vec4 cut ) {
        // No side is quite straight.
        p += 0.11 * sin( p.yx * vec2( 2.3, 2.9 ) + sin( p * 1.3 ) );
        vec2 i = floor( p );
        vec2 f = p - i;
        float near = 8.0;
        float next = 8.0;
        vec3 stone = vec3( 0.0 );
        for ( int k = 0; k < 9; k ++ ) {
          vec2 cell = vec2( k % 3, k / 3 ) - 1.0;
          vec3 h = chance( i + cell );
          float d = length( cell + 0.1 + h.xy * 0.8 - f );
          if ( d < near ) {
            next = near;
            near = d;
            stone = h;
          } else next = min( next, d );
        }
        // Large stones nearly touch, small ones sit in more cement.
        float gap = 0.07 + 0.6 * stone.z * stone.z;
        float solid = smoothstep( gap - blur, gap + blur, next - near );
        cut = vec4( solid, stone.xy - 0.5, fract( stone.x * 9.0 + stone.z * 23.0 ) );
        float shade = fract( stone.z * 17.0 + stone.x * 5.0 );
        vec3 tint = mix( vec3( 1.1, 1.0, 0.86 ), vec3( 0.92, 1.0, 1.12 ), fract( stone.y * 7.0 + stone.z * 3.0 ) );
        return mix( vec3( 0.72 ), tint * ( 0.42 + 2.9 * shade * shade * shade ), solid );
      }
      float schlick( float facing ) { return 0.06 + 0.94 * pow( 1.0 - facing, 5.0 ); }

      /** Tilt of the facet that shows a point to the eye. Zero for a perfect mirror. */
      vec2 tilt( vec3 to, vec3 eye ) {
        vec3 h = normalize( to ) + eye;
        return h.xz / h.y;
      }
      /**
       * GGX lobe summed along one axis, and across a slice of it. Facets that lean towards the eye fill
       * more of its view: steep is how flat it looks across the floor, as a tangent.
       */
      float along( float s, float a, float steep ) { return 0.5 * ( s - steep * a * a ) / sqrt( s * s + a * a ); }
      float across( float s, float a ) { float u = s / a; return ( u / ( 1.0 + u * u ) + atan( u ) ) * 0.31831; }

      /**
       * A light as the facets show it. Near and far are its ends, left and right its sides, and best is the facet that
       * shows the place on it closest to where a mirror would look.
       */
      float shown( vec2 near, vec2 far, float left, float right, vec2 best, vec3 eye, float a ) {
        float steep = eye.z / eye.y;
        float slice = sqrt( a * a + best.y * best.y );
        float share = abs( along( far.y, a, steep ) - along( near.y, a, steep ) ) * abs( across( right, slice ) - across( left, slice ) );
        return share * schlick( max( dot( eye, normalize( vec3( best.x, 1.0, best.y ) ) ), 0.0 ) );
      }

      void main() {
        vec3 view = cameraPosition - vWorld;
        vec3 eye = normalize( view );
        float away = length( view );

        // Laid by hand: gloss drifts over a metre or so, and the surface is never perfectly flat.
        // What is too fine to see at a distance would only flicker there.
        vec2 grain = fwidth( vWorld.xz );
        float pixel = max( grain.x, grain.y );
        vec3 broad = noise( vWorld.xz * 1.3 );
        vec3 fine = noise( vWorld.xz * 7.1 );
        vec2 wave = broad.yz * uWaves.x * smoothstep( 0.5, 0.1, pixel * 1.3 ) + fine.yz * uWaves.y * smoothstep( 0.5, 0.1, pixel * 7.1 );
        #ifdef UPKEEP
          // The work has passed whatever lies nearer than its front.
          float old = 1.0 - smoothstep( - 0.06, 0.06, vWorld.z - uWork.x );
          float worn = old * uWork.z;
          wave += old * uWork.y * noise( vWorld.xz * vec2( 0.8, 0.62 ) + 5.7 ).yz * smoothstep( 0.5, 0.1, pixel * 0.8 );
        #endif
        float rough = uRough * ( 1.0 + ( broad.x * 0.65 + fine.x * 0.35 - 0.5 ) * 0.22 * smoothstep( 16.0, 5.0, away ) );

        // Under the gloss, close to the camera: ground concrete. Further off it blends to one tone.
        // Judged for a picture 1000 pixels high, so every screen shows the same.
        vec3 mineral = vec3( 1.0 );
        float gloss = 1.0;
        float size = pixel * uResolution.y * 0.001;
        if ( size < 0.016 ) {
          vec4 cut;
          vec3 seen = aggregate( vWorld.xz * 34.0, 0.04 + pixel * 17.0, cut );
          float cement = 1.0;
          if ( size < 0.005 ) {
            vec4 grit;
            vec3 sand = aggregate( vWorld.xz * 170.0 + 7.3, 0.1 + pixel * 85.0, grit );
            float close = smoothstep( 0.005, 0.0015, size );
            seen *= mix( vec3( 1.0 ), sand, 0.4 * close );
            // Sand grains in the cement shine like small stones.
            cement = 1.0 - 0.85 * grit.x * grit.w * close;
          }
          float near = smoothstep( 0.016, 0.004, size );
          mineral = mix( mineral, seen * uStone, near );
          // Stones are harder than cement. They come out of the grinding with a tighter shine, each face with a lean of its own.
          rough *= mix( 1.0, mix( mix( 1.0, uPolish.x, cement ), mix( 1.0, uPolish.y, cut.w ), cut.x ), near );
          gloss = mix( 1.0, mix( mix( 1.0, uPolish.z, cement ), 1.0, cut.x ), near );
          wave += cut.yz * cut.x * uPolish.w * near;
        }
        #ifdef UPKEEP
          // Years of traffic have taken the gloss. Tyres have left dark streaks along their tracks, and pallets have scuffed the rest.
          float aside = ( abs( vWorld.x ) - 0.5 ) * 5.0;
          float track = exp( - aside * aside );
          float scuffs = noise( vWorld.xz * vec2( 8.0, 0.9 ) + 3.1 ).x;
          float rubber = track * smoothstep( 0.3, 0.75, noise( vWorld.xz * vec2( 19.0, 0.35 ) + 9.2 ).x );
          rough = mix( rough, 0.29 + 0.16 * broad.x - 0.06 * track, worn );
        #endif
        float a = rough * rough;

        // Where a perfect mirror would show the ceiling and the end wall, measured from here.
        float ceiling = - view.z * LAMP_HEIGHT / view.y;
        float wall = - uDoor.x - vWorld.z;
        float level = - wall * view.y / view.z;
        vec2 side = vec2( - 1.0, 1.0 );

        float light = 0.0;
        // Far off to their side, no facet shows the lamps.
        float off = tilt( vec3( - vWorld.x, LAMP_HEIGHT, clamp( ceiling, - 90.0, 9.0 ) ), eye ).x + wave.x;
        if ( abs( off ) < a * 12.0 ) for ( int i = 0; i < LAMPS; i ++ ) {
          float at = - uLamps.x - float( i ) * uLamps.y;
          float z = at - vWorld.z;
          float best = clamp( ceiling, z - uLamps.w, z + uLamps.w );
          vec2 x = side * uLamps.z - vWorld.x;
          vec2 left = tilt( vec3( x.x, LAMP_HEIGHT, best ), eye ) + wave;
          vec2 right = tilt( vec3( x.y, LAMP_HEIGHT, best ), eye ) + wave;
          light += lit( at ) * exp( - uAir.y * length( vec2( z, LAMP_HEIGHT ) ) ) * shown(
            tilt( vec3( - vWorld.x, LAMP_HEIGHT, z + uLamps.w ), eye ) + wave,
            tilt( vec3( - vWorld.x, LAMP_HEIGHT, z - uLamps.w ), eye ) + wave,
            left.x, right.x, vec2( 0.5 * ( left.x + right.x ), left.y ), eye, a );
        }
        float best = clamp( level, 0.0, uDoor.y );
        vec2 x = side * uDoor.z - vWorld.x;
        float beside = clamp( view.x * wall / view.z, x.x, x.y );
        float portal = exp( uAir.y * wall ) * shown(
          tilt( vec3( beside, 0.0, wall ), eye ) + wave,
          tilt( vec3( beside, uDoor.y, wall ), eye ) + wave,
          tilt( vec3( x.x, best, wall ), eye ).x + wave.x,
          tilt( vec3( x.y, best, wall ), eye ).x + wave.x,
          tilt( vec3( beside, best, wall ), eye ) + wave, eye, a );
        #ifdef DOCK
          // Low down, a mirror shows the yard and not the sky.
          portal *= mix( 0.3, 1.0, smoothstep( 0.2, 1.9, level ) ) * 0.62;
        #endif
        // Seen very flat, facets hide behind each other.
        float open = 2.0 / ( 1.0 + sqrt( 1.0 + a * a * ( 1.0 / ( eye.y * eye.y ) - 1.0 ) ) );

        vec3 body = uBase * mineral * lit( vWorld.z );
        #ifdef DOCK
          body += uBase * mineral * daylight( vWorld, vec3( 0.0, 1.0, 0.0 ) ) * 1.6;
        #endif
        vec2 image = gl_FragCoord.xy / uResolution;
        float clean = 1.0;
        vec3 marks = vec3( 0.0 );
        #ifdef UPKEEP
          // Seen this flat, a wavy mirror moves its image up and down, and hardly sideways.
          image += vec2( wave.x * eye.y * uResolution.y / uResolution.x, wave.y ) * 2.0;
          clean -= 0.75 * worn;
          body *= 1.0 + worn * ( 0.5 + 2.6 * scuffs * broad.x - 1.1 * rubber );
          // In the tracks of the wheels, two lines of light with a mark every 0.3 m and a longer one every 1.5 m.
          float across_ = abs( vWorld.x ) - 0.5;
          float run = vWorld.z - uWork.x;
          float ruler = line( across_, 0.007, grain.x );
          float reach = 0.045 + 0.075 * step( abs( every( run, 1.5 ) ), 0.02 + grain.y );
          ruler = max( ruler, line( every( vWorld.z, 0.3 ), 0.006, grain.y ) * step( 0.0, across_ ) * smoothstep( reach + grain.x, reach, across_ ) );
          marks = vec3( 0.36, 0.38, 0.42 ) * uWork.w * ruler * ( 1.0 - old ) * ( 0.75 + 2.5 * exp( - max( run, 0.0 ) * 1.4 ) );
        #endif
        vec3 color = body + ( texture2D( uMirror, image ).rgb * schlick( eye.y ) * clean + ( uLampLight * light + uDoorLight * portal ) * open ) * gloss + laserLight( vWorld ) + marks;
        gl_FragColor = vec4( air( color, vWorld ), 1.0 );
        ${finish}
      }`,
  });
}

/** Fine dust adrift in the light. It fills a box that travels with the camera. */
export const dust = { x: 1.3, y: 3.4, z: 13 };

export function createDust(shared: HallUniforms, count: number, defines: Defines = {}) {
  const geometry = new BufferGeometry();
  const places = Float32Array.from({ length: count * 3 }, () => Math.random());
  const seeds = Float32Array.from({ length: count * 4 }, () => Math.random());
  geometry.setAttribute("position", new Float32BufferAttribute(places, 3));
  geometry.setAttribute("seed", new Float32BufferAttribute(seeds, 4));
  const material = new ShaderMaterial({
    defines,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      ...shared,
      /** Focus distance, blur far behind it in pixels, pixels per metre at one metre, strength. */
      uFocus: { value: new Vector4(10, 0, 1000, 0) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform vec4 uFocus;
      uniform float uTime;
      varying vec3 vWorld;
      varying float vLight;
      varying float vSharp;
      void main() {
        vec3 box = vec3( ${dust.x * 2}, ${dust.y}, ${dust.z.toFixed(1)} );
        vec3 drift = vec3( 0.021, 0.012, 0.03 ) * ( seed.xyz - vec3( 0.5, 0.35, 0.5 ) ) * uTime;
        drift += vec3( 0.05, 0.03, 0.05 ) * sin( uTime * ( 0.13 + seed.yzx * 0.2 ) + seed.zxy * 6.28 ) / box;
        vec3 at = fract( position + drift + vec3( 0.0, 0.0, - cameraPosition.z / box.z ) );
        // Fade where the box ends, so nothing pops in or out.
        vec3 edge = smoothstep( vec3( 0.0 ), vec3( 0.12 ), at ) * smoothstep( vec3( 1.0 ), vec3( 0.88 ), at );
        vWorld = vec3( ( at.x - 0.5 ) * box.x, at.y * box.y, cameraPosition.z - 0.35 - at.z * box.z );
        vec4 view = viewMatrix * vec4( vWorld, 1.0 );
        gl_Position = projectionMatrix * view;
        float far = - view.z;
        float grain = ( 0.0009 + 0.0016 * seed.w * seed.w ) * uFocus.z / far;
        float disc = abs( uFocus.y * ( far - uFocus.x ) / far ) * 2.0;
        float size = max( grain + disc, 1.6 );
        gl_PointSize = min( size, 90.0 );
        vSharp = 1.4 / size;
        // The same light, spread over a larger disc.
        vLight = edge.x * edge.y * edge.z * grain * grain / ( size * size ) * ( 0.65 + 0.35 * sin( uTime * ( 0.6 + seed.x ) + seed.y * 6.28 ) );
      }`,
    fragmentShader: /* glsl */ `
      uniform vec4 uFocus;
      varying float vLight;
      varying float vSharp;
      ${hall}
      void main() {
        float r = length( gl_PointCoord - 0.5 ) * 2.0;
        float shape = 1.0 - smoothstep( 1.0 - max( vSharp, 0.12 ), 1.0, r );
        float below = LAMP_HEIGHT - vWorld.y;
        vec3 light = uLampLight * below / ( below * below + vWorld.x * vWorld.x ) * lit( vWorld.z );
        #ifdef DOCK
          light += daylight( vWorld, vec3( 0.0, 0.0, - 1.0 ) ) * 9.0;
        #endif
        light *= vLight * shape * uFocus.w;
        gl_FragColor = vec4( light, 1.0 );
        ${expose}
      }`,
  });
  return { geometry, material };
}

/** The end wall with the dock door: panels, rails, a curtain of slats, and the yard outside on an overcast morning. */
export function createGateMaterial(shared: HallUniforms) {
  return new ShaderMaterial({
    defines: { DOCK: 1, LAMPS: dock.lamps },
    side: DoubleSide,
    uniforms: { ...shared },
    vertexShader,
    fragmentShader: /* glsl */ `
      ${hall}
      float line( float d, float width, float pixel ) {
        return clamp( ( width + pixel ) * 0.5 / pixel - abs( d ) / pixel, 0.0, 1.0 ) * min( width / pixel, 1.0 );
      }
      /** 1 inside a band, with an edge one pixel wide. */
      float within( float x, float from, float to, float pixel ) {
        return clamp( ( x - from ) / pixel + 0.5, 0.0, 1.0 ) * clamp( ( to - x ) / pixel + 0.5, 0.0, 1.0 );
      }

      float ripple( float x ) { return sin( x ) + 0.6 * sin( x * 2.3 + 1.7 ) + 0.4 * sin( x * 5.1 + 0.6 ); }

      /** An overcast morning: a yard of wet concrete slabs, trees and halls in the mist at its end, and sky. */
      vec3 outside( vec3 way ) {
        float rise = way.y / length( way.xz );
        float turn = way.x / - way.z;
        float soft = max( fwidth( rise ), 0.0012 );
        if ( rise < 0.0 ) {
          vec2 at = cameraPosition.xz + way.xz * cameraPosition.y / max( - way.y, 1e-4 );
          float far = length( at - vec2( 0.0, uGate.x ) );
          vec2 wide = fwidth( at );
          // Joints every five metres, and slabs that have dried differently.
          float joint = max( line( ( fract( at.x / 5.0 + 0.3 ) - 0.5 ) * 5.0, 0.03, max( wide.x, 1e-4 ) ), line( ( fract( at.y / 5.0 ) - 0.5 ) * 5.0, 0.03, max( wide.y, 1e-4 ) ) );
          float dry = 1.0 + 0.1 * sin( floor( at.x / 5.0 + 0.3 ) * 2.4 + floor( at.y / 5.0 ) * 4.1 ) + 0.03 * ripple( at.x * 1.7 + at.y * 0.4 );
          return uDay * mix( 0.1 * dry * ( 1.0 - 0.6 * joint ), 0.5, 1.0 - exp( - far * 0.03 ) );
        }
        float light = mix( 0.52, 0.27, smoothstep( 0.0, 0.32, rise ) ) * ( 1.0 + 0.02 * ripple( turn * 7.0 + rise * 19.0 ) );
        float trees = 0.011 + 0.0016 * ripple( turn * 90.0 ) + 0.0009 * ripple( turn * 310.0 );
        light = mix( light, 0.43, smoothstep( soft, - soft, rise - trees ) );
        light = mix( light, 0.39, smoothstep( soft, - soft, max( rise - 0.021, 0.034 - turn ) ) );
        light = mix( light, 0.33, smoothstep( soft, - soft, max( rise - 0.03, turn + 0.052 ) ) );
        return uDay * light;
      }

      void main() {
        vec3 at = upright( vWorld );
        float side = abs( at.x );
        vec2 pixel = max( vec2( fwidth( vWorld.x ), fwidth( vWorld.y ) ), 1e-4 );
        float up = at.y - uGate.z;

        // The lamps over the aisle light the wall from above, less and less towards the floor.
        float lamp = 0.0;
        for ( int i = 0; i < LAMPS; i ++ ) {
          vec3 to = vec3( at.x, LAMP_HEIGHT - at.y, - uGate.x - ${lamps.first.toFixed(1)} - float( i ) * ${lamps.gap.toFixed(1)} );
          float d = dot( to, to );
          lamp += max( to.y, 0.0 ) * to.z / ( d * d );
        }
        vec3 light = uLampLight * uWave.y * lamp * ${((lamps.width * lamps.length) / Math.PI).toFixed(3)};
        // Daylight thrown back by the wet yard and the floor in front of the door.
        light += uDay * 0.02 * uGate.z * exp( - 1.1 * length( vec2( max( side - uGate.y, 0.0 ), at.y * 0.55 ) ) );

        // Insulated panels, a metre wide, with fine ribs, on a concrete kerb.
        float rib = 0.5 + 0.5 * cos( at.x * 62.8 );
        float tone = 0.15 * ( 1.0 - 0.1 * rib * smoothstep( 0.05, 0.02, pixel.x ) );
        tone *= 1.0 - 0.7 * line( ( fract( at.x + 0.5 ) - 0.5 ), 0.014, pixel.x );
        tone = mix( tone, 0.2, within( at.y, - 1.0, 0.3, pixel.y ) );
        tone *= mix( 0.55, 1.0, smoothstep( 0.0, 0.5, at.y ) );

        // Frame, the box the curtain rolls into, and the switch beside it.
        float frame = within( side, uGate.y - 0.01, uGate.y + 0.14, pixel.x ) * within( at.y, - 1.0, ${(dock.height + 0.05).toFixed(2)}, pixel.y );
        float box = within( side, - 1.0, uGate.y + 0.24, pixel.x ) * within( at.y, ${dock.height.toFixed(2)}, ${(dock.height + 0.55).toFixed(2)}, pixel.y );
        float control = within( at.x, uGate.y + 0.62, uGate.y + 0.8, pixel.x ) * within( at.y, 1.2, 1.5, pixel.y );
        tone = mix( tone, 0.11, frame );
        tone = mix( tone, 0.13 + 0.14 * line( at.y - ${(dock.height + 0.53).toFixed(2)}, 0.03, pixel.y ), box );
        tone = mix( tone, 0.05, control );
        vec3 color = light * tone;
        // The edge of the rail catches the daylight from outside.
        color += uDay * 0.2 * line( side - uGate.y - 0.012, 0.034, pixel.x ) * within( at.y, 0.0, uGate.z, pixel.y );

        if ( side < uGate.y && at.y < ${dock.height.toFixed(2)} ) {
          // Slats, each slightly curved. They travel up with the lower edge.
          float turn = ( fract( up / 0.1 ) - 0.5 );
          float slat = mix( 1.0, ( 0.62 + 1.1 * ( 0.5 - turn ) * ( 0.5 + turn ) * 2.0 + turn * 0.5 ) * ( 1.0 - 0.75 * line( abs( turn ) * 0.1 - 0.05, 0.012, pixel.y ) ), smoothstep( 0.07, 0.025, pixel.y ) );
          vec3 curtain = light * 0.12 * slat;
          // A stiff lower edge with a rubber lip.
          curtain = mix( curtain, light * 0.2, within( up, 0.025, 0.12, pixel.y ) );
          curtain = mix( curtain, vec3( 0.0004 ), within( up, - 1.0, 0.025, pixel.y ) );
          vec3 day = uMirrored > 0.5 ? vec3( 0.0 ) : outside( vWorld - cameraPosition );
          // The steel sill the curtain closes on.
          day = mix( day, uDay * 0.03, within( at.y, - 1.0, 0.035, pixel.y ) );
          color = mix( day, curtain, clamp( up / pixel.y + 0.5, 0.0, 1.0 ) );
        }
        gl_FragColor = vec4( air( color, vWorld ), 1.0 );
        ${finish}
      }`,
  });
}

/** Steel posts that keep trucks off the frame. */
export function createBollardMaterial(shared: HallUniforms) {
  return new ShaderMaterial({
    defines: { DOCK: 1 },
    side: DoubleSide,
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec3 vNormal;
      void main() {
        vec4 world = modelMatrix * vec4( position, 1.0 );
        vWorld = world.xyz;
        vNormal = normal;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vNormal;
      ${hall}
      void main() {
        vec3 at = upright( vWorld );
        vec3 normal = normalize( vNormal );
        vec3 color = uLampLight * uWave.y * ( 0.00006 + 0.0009 * max( normal.y, 0.0 ) ) * ( 1.0 + normal.z );
        // A reflecting band near the top.
        color *= 1.0 + 5.0 * smoothstep( 0.006, 0.0, abs( at.y - 0.92 ) - 0.05 );
        color += daylight( at, normal ) * 0.06 + shine( at, normalize( at - upright( cameraPosition ) ), normal, 0.16 ) * 0.8;
        gl_FragColor = vec4( air( color, vWorld ), 1.0 );
        ${finish}
      }`,
  });
}
