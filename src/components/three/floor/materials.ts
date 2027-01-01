import { CustomBlending, DstAlphaFactor, ShaderMaterial, SrcAlphaFactor, Vector2, Vector4, type Color, type IUniform, type Texture } from "three";
import { expose, stretch } from "../lens";
import type { Glass } from "./glass";
import { course, HALL, studio } from "./studio";

/** Heights in the coating, in metres: all of it, and the top of its quartz. As in assets/floor/textures.py. */
export const coat = { tall: 0.2, bed: 0.09 };
/** Metres across one tile of the quartz picture. */
const TILE = 0.6;

export interface Surfaces {
  sides: Texture;
  sidesDetail: Texture;
  top: Texture;
  topDetail: Texture;
  /** The same concrete ground right through the paste, so every stone shows. */
  polished: Texture;
  strata: Texture;
  /** A bed of broadcast quartz from above: red and green hold the slope of each face, blue the root of its tone. */
  quartz: Texture;
  resin: Texture;
  /** The hall around the model, for everything glossy to mirror. */
  hall: Texture;
  /** Creases of plastic foil: red and green hold their slope. */
  foil: Texture;
}

/** Values every material reads, so one assignment per frame drives the whole studio. */
export interface Shared {
  uRig: IUniform<Vector2>;
  /** Strength of the lamps. */
  uPower: IUniform<number>;
  /** Level of detail in the textures: 0, or less for a picture of many exposures. */
  uFine: IUniform<number>;
  /** For what a satin edge gathers from many sides: a turn, and a share of the way outwards. Each exposure has its own, so together they leave no steps. */
  uLook?: IUniform<Vector2>;
  /** Strength of each long light, from left to right. */
  uTubes: IUniform<Vector4>;
  /** The lamp that follows the visitor's hand: its place in the rig, and its strength. */
  uHand: IUniform<Vector4>;
  /** 1 while resin is poured, 0 while machines work the concrete. */
  uWild: IUniform<number>;
  /** The hall around everything, for whatever is glossy. */
  uHall?: IUniform<Texture>;
}

/** Values that belong to one layer: where it is, and how strongly it is picked out. */
export interface Focus {
  /** Corner cut, height of the underside, thickness, scale. */
  uLayer: IUniform<Vector4>;
  uDim: IUniform<number>;
  uGlow: IUniform<number>;
  uScan: IUniform<number>;
}

// Rounded edges can be thinner than a pixel. Centroid sampling keeps their values on the surface.
const vertex = /* glsl */ `
  centroid varying vec3 vWorld;
  centroid varying vec3 vNormal;
  /** The same normal, sampled in the middle of the pixel. Only its rate of change is used. */
  varying vec3 vBend;
  #ifdef USE_UV
    varying vec2 vUv;
  #endif
  #ifdef USE_INSTANCING
    varying float vSeed;
  #endif
  #ifdef RAIN
    uniform float uFront;
    ${course}
  #endif
  void main() {
    vec4 local = vec4( position, 1.0 );
    vec3 facing = normal;
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
      facing = mat3( instanceMatrix ) * facing;
      vSeed = fract( sin( dot( instanceMatrix[ 3 ].xz, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
    #endif
    #ifdef USE_UV
      vUv = uv;
    #endif
    vec4 world = modelMatrix * local;
    #ifdef RAIN
      // Quartz is thrown into the wet resin: each grain falls where the resin has just arrived.
      if ( uFront < 8.0 ) {
        vec4 home = modelMatrix * instanceMatrix[ 3 ];
        float fall = clamp( 1.0 + ( behind( home.xz, uFront ) - vSeed * 0.35 ) / 1.1, 0.0, 1.0 );
        world.xyz = mix( home.xyz, world.xyz, smoothstep( 0.0, 0.3, fall ) ) + vec3( 0.0, 0.75 * ( 1.0 - fall * fall ), 0.0 );
      }
    #endif
    vWorld = world.xyz;
    // Layers change thickness, so normals need the inverse scale.
    mat3 m = mat3( modelMatrix );
    vNormal = normalize( m * ( facing / vec3( dot( m[ 0 ], m[ 0 ] ), dot( m[ 1 ], m[ 1 ] ), dot( m[ 2 ], m[ 2 ] ) ) ) );
    vBend = vNormal;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const varyings = /* glsl */ `
  centroid varying vec3 vWorld;
  centroid varying vec3 vNormal;
  varying vec3 vBend;
  uniform vec4 uLayer;
  uniform float uDim;
  uniform float uGlow;
  uniform float uScan;
`;

/** The picked layer gets a fine line of light along its upper edge and one pass of the levelling laser. */
const focus = /* glsl */ `
  vec3 picked( vec2 at, float cut, float below, float width, vec3 n, vec3 v ) {
    // Which way the nearest side of the slab faces.
    vec2 room = HALF - abs( at );
    float corner = ( HALF.x + HALF.y - cut - at.x - at.y ) * 0.70711;
    vec2 side = min( room.x, room.y ) > corner ? vec2( 0.70711 ) : room.x < room.y ? vec2( sign( at.x ), 0.0 ) : vec2( 0.0, sign( at.y ) );
    // Zero in the middle of the rounded edge, growing across the top and down the side alike.
    // The pixel size is taken before the sign is dropped, or the line would break up where it crosses zero.
    float across = inset( at, cut ) - below;
    float px = max( fwidth( across ), 1e-4 );
    float rim = abs( across );
    float line = 1.0 - smoothstep( width, max( width, px * 0.4 ) + px * 1.2, rim );
    // Along the back the edge lies on the outline, thinner than a pixel, and would break into dots. Only its glow is left there.
    line *= smoothstep( 0.02, 0.2, dot( n, v ) ) * smoothstep( -0.02, 0.1, dot( side, v.xz ) );
    float glow = exp( -rim * 24.0 ) * 0.055;
    float sweep = dot( at, vec2( 0.80, 0.60 ) ) - uScan;
    float beam = exp( -sweep * sweep / 0.00016 ) * 0.9 + exp( -abs( sweep ) * 15.0 ) * 0.05;
    return vec3( 0.88, 0.94, 1.0 ) * ( ( line * 0.8 + glow ) * uGlow + beam * step( -4.0, uScan ) );
  }
`;

/** A layer as the ones below it see it. */
export interface Overhead {
  /** Corner cut, underside, top side, share of light it stops. */
  slab: Vector4;
  /** Colour of its cut edge in a mirror. Then how far its pour has come, over 8 once it is done. */
  brink: Vector4;
}

interface Options {
  above: Overhead[];
  shared: Shared;
  focus: Focus;
}

function material(
  fragmentShader: string,
  { above, shared, focus: own }: Options,
  uniforms: Record<string, IUniform>,
  more: { defines?: Record<string, unknown>; blend?: boolean } = {},
) {
  const overhead = { uAbove: { value: above.map(({ slab }) => slab) }, uBrink: { value: above.map(({ brink }) => brink) } };
  return new ShaderMaterial({
    defines: { RAKED: "", ABOVE: above.length, HALL, ...more.defines },
    uniforms: { ...shared, ...own, ...(above.length ? overhead : {}), ...uniforms },
    vertexShader: vertex,
    fragmentShader: varyings + course + studio + focus + fragmentShader,
    // Light is added at full strength while the body lets the layer behind shine through.
    ...(more.blend ? { transparent: true, premultipliedAlpha: true } : {}),
  });
}

/**
 * A layer that is still being poured ends in a rounded front, a quarter ellipse from the crown down to
 * the foot. Follows the line of sight to it, through the top or a side of the layer, and turns the
 * normal to match. Returns how fresh the place is, 1 at the front and 0 where all is calm, how steep
 * the front is there, 0 on its crown and 1 at its foot, and how much of the bend falls into one pixel,
 * as extra roughness. Without that, far fronts would break into pearls.
 */
const pour = /* glsl */ `
  /** How far the pour has come. Over 8 it is done. */
  uniform float uFront;
  uniform sampler2D uResin;
  vec3 pour( inout vec3 p, inout vec3 g, vec3 v, float cut, float crown, float tall ) {
    float reach = mix( 0.008, 0.035 + tall * 1.1, uWild );
    float fall = max( v.y, 0.04 );
    vec2 way = heading( p.xz );
    // Everything is counted from where the line of sight meets the plane of the finished top.
    float s0 = clamp( crown - p.y, 0.0, tall );
    float q0 = 1.0 - behind( p.xz, uFront ) / reach;
    float pixel = ( abs( dot( dFdx( vWorld.xz ), way ) ) + abs( dot( dFdy( vWorld.xz ), way ) ) ) / reach;
    float bend = min( pixel * 0.3, 0.3 ) * smoothstep( - pixel, 0.4, q0 );
    float deep = 1.0 - s0 / tall;
    float steep = 0.0;
    if ( q0 > 0.0 && q0 * q0 + deep * deep > 1.0 ) {
      float run = - dot( v.xz, way ) / ( fall * reach );
      float q = q0 - run * s0;
      float s = s0;
      vec2 at = p.xz;
      // The front winds, so look again from wherever the line of sight has got to.
      for ( int i = 0; i < LOOKS; i ++ ) {
        float a = run * run + 1.0 / ( tall * tall );
        float b = q * run - 1.0 / tall;
        float d = b * b - a * q * q;
        if ( d < 0.0 ) discard;
        s = ( - b - sqrt( d ) ) / a;
        at = p.xz - v.xz * ( ( s - s0 ) / fall );
        way = heading( at );
        run = - dot( v.xz, way ) / ( fall * reach );
        q = 1.0 - behind( at, uFront ) / reach - run * s;
      }
      // Past the foot or the outline there is nothing left to hit.
      if ( s < s0 || s > tall || inset( at / uLayer.w, cut ) < -0.003 ) discard;
      p -= v * ( ( s - s0 ) / fall );
      steep = clamp( q + run * s, 0.0, 1.0 );
      g = normalize( vec3( way.x * steep / reach, ( 1.0 - s / tall ) / tall, way.y * steep / reach ) );
    }
    // The liquid still rocks behind its front.
    float rest = max( - q0 * reach, 0.0 );
    float fresh = exp( - rest * 2.4 );
    vec2 rock = ( texture2D( uResin, p.xz * 0.62 - way * uFront * 0.16 ).rg - 0.5 ) * 0.062 + way * sin( rest * 19.0 ) * 0.006;
    g = normalize( g + vec3( rock.x, 0.0, rock.y ) * fresh * smoothstep( 0.0, 0.2, rest ) * uWild );
    return vec3( fresh, steep, bend );
  }
`;

/**
 * Sawn and broken concrete. Both share one shader and differ in their picture. With a front it can be cast.
 * A mirrored one stands upside down under the floor and leaves a gap there, see groundMaterial.
 */
export function concreteMaterial(options: Options, surfaces: Surfaces, side: boolean, front?: IUniform<number>, mirrored = false) {
  const picture = side
    ? { uColour: { value: surfaces.sides }, uDetail: { value: surfaces.sidesDetail } }
    : { uColour: { value: surfaces.top }, uDetail: { value: surfaces.topDetail } };
  const cast = front && {
    uFront: front,
    uResin: { value: surfaces.resin },
    uOpen: { value: surfaces.polished },
    uGrit: { value: surfaces.topDetail },
  };
  return material(
    /* glsl */ `
    #ifdef CAST
      #define LOOKS 5
      ${pour}
      uniform sampler2D uOpen;
      uniform sampler2D uGrit;
    #endif
    uniform sampler2D uColour;
    uniform sampler2D uDetail;
    varying vec2 vUv;
    void main() {
      vec3 g = normalize( vNormal );
      vec3 p = vWorld;
      vec3 v = normalize( cameraPosition - p );
      #ifdef MIRRORED
        g.y = - g.y; p.y = - p.y; v.y = - v.y;
      #endif
      vec3 base = read( uColour, vUv ).rgb;
      base *= 0.62 + 0.55 * dot( base, vec3( 0.333 ) );
      vec2 slope = read( uDetail, vUv ).rg * 2.0 - 1.0;
      #ifdef SIDE
        vec3 along = normalize( vec3( g.z, 1e-4, -g.x ) );
        vec3 n = normalize( along * slope.x + vec3( 0.0, slope.y, 0.0 ) + g * sqrt( max( 1.0 - dot( slope, slope ), 0.02 ) ) );
      #else
        vec3 n = normalize( vec3( slope.x, 1.0, -slope.y ) );
      #endif
      // No sawn edge stays sharp. It is a little round and chipped, and catches the light.
      vec2 room = HALF - abs( p.xz / uLayer.w );
      #ifdef SIDE
        float rim = uLayer.y + uLayer.z - p.y;
        vec3 turned = g + vec3( 0.0, 1.0, 0.0 );
      #else
        float rim = min( room.x, room.y );
        vec3 turned = vec3( 0.0, 1.0, 0.0 ) + ( room.x < room.y ? vec3( sign( p.x ), 0.0, 0.0 ) : vec3( 0.0, 0.0, sign( p.z ) ) );
      #endif
      float chip = dot( slope, slope ) * 0.05 + 0.006 * smoothstep( 0.45, 0.8, base.g * 3.0 );
      n = normalize( mix( n, normalize( turned ), 0.85 * exp( - max( rim, 0.0 ) / ( 0.0035 + chip ) ) ) );
      float wet = 0.0;
      float whole = 1.0;
      #ifdef CAST
        if ( uFront < 8.0 ) {
          vec3 h = g;
          vec3 poured = pour( p, h, v, uLayer.x, uLayer.y + uLayer.z, uLayer.z );
          wet = poured.x;
          if ( poured.y > 0.0 ) {
            whole = 0.0;
            // The front of fresh concrete, stones and all, wrapped from three sides.
            vec3 side = pow( abs( h ), vec3( 4.0 ) );
            side /= side.x + side.y + side.z;
            vec3 q = p / ( 2.0 * HALF.x ) + 0.5;
            vec2 flat_ = ( p.xz + HALF ) / ( 2.0 * HALF );
            base = texture2D( uOpen, flat_ ).rgb * side.y + texture2D( uOpen, q.xy ).rgb * side.z + texture2D( uOpen, q.zy ).rgb * side.x;
            base *= 0.62 + 0.55 * base.g;
            slope = ( texture2D( uGrit, flat_ ).rg * side.y + texture2D( uGrit, q.xy ).rg * side.z + texture2D( uGrit, q.zy ).rg * side.x ) * 3.2 - 1.6;
            // Fresh concrete slumps in lumps.
            vec2 lumps = texture2D( uResin, flat_ * 1.7 ).rg * side.y + texture2D( uResin, q.xy * 1.7 ).rg * side.z + texture2D( uResin, q.zy * 1.7 ).rg * side.x - 0.5;
            slope += lumps * 1.5 * smoothstep( 0.0, 0.3, poured.y );
            vec3 across = vec3( COURSE.y, 0.0, -COURSE.x );
            n = normalize( h + across * slope.x + cross( h, across ) * slope.y );
          } else {
            n = normalize( n + h - g );
          }
        }
      #endif
      vec3 colour = base * ( 1.0 - 0.42 * wet ) * received( p, n );
      if ( wet > 0.0 ) {
        vec3 r = reflect( -v, n );
        float facing = max( dot( n, v ), 0.0 );
        colour += seen( p, r, 0.42, facing ) * between( p, r, 0.42 ).x * fresnel( 0.04, facing ) * wet;
      }
      // The slab stands on a dark floor, so its foot loses light.
      #ifdef SIDE
        colour *= 0.55 + 0.45 * smoothstep( -0.02, 0.26, p.y - uLayer.y );
      #endif
      vec2 at = p.xz / uLayer.w;
      float corner = smoothstep( 0.02, 0.10, ( HALF.x + HALF.y - uLayer.x - at.x - at.y ) * 0.70711 ) * whole;
      colour = colour * uDim + picked( at, uLayer.x, uLayer.y + uLayer.z - p.y, 0.0016, g, v ) * corner;
      gl_FragColor = vec4( colour, 1.0 );
      ${expose}
      #ifdef MIRRORED
        gl_FragColor.a = 0.0;
      #endif
    }`,
    options,
    { ...picture, ...cast },
    { defines: { USE_UV: "", ...(side ? { SIDE: "" } : {}), ...(cast ? { CAST: "" } : {}), ...(mirrored ? { MIRRORED: "" } : {}) } },
  );
}

/** Drawn steel wire. It shows once the concrete that holds it has arrived. */
export function steelMaterial(options: Options, front: IUniform<number>) {
  return material(
    /* glsl */ `
    uniform float uFront;
    void main() {
      if ( uFront < 8.0 && behind( vWorld.xz, uFront ) < 0.3 ) discard;
      vec3 n = normalize( vNormal );
      vec3 v = normalize( cameraPosition - vWorld );
      vec3 r = reflect( -v, n );
      vec3 metal = vec3( 0.40, 0.395, 0.385 );
      vec3 colour = metal * ( seen( vWorld, r, 0.5, max( dot( n, v ), 0.0 ) ) * 0.8 + received( vWorld, n ) * 0.16 );
      gl_FragColor = vec4( colour * uDim + uGlow * 0.02, 1.0 );
      ${expose}
    }`,
    options,
    { uFront: front },
  );
}

/** The marks of a power trowel. Needs the texture `uResin`. */
export const trowel = /* glsl */ `
  /**
   * One pass of a power trowel. Its blades turn while the machine drives along a lane, so each of
   * them leaves an arc behind, and the arcs lie on each other like scales. Returns the slope of the
   * fine grooves and how hard the place was burnished.
   */
  vec3 trowelled( vec2 at, vec2 drive, float shift ) {
    const float R = 0.40;
    vec2 q = vec2( at.x * drive.y - at.y * drive.x, dot( at, drive ) );
    float lane = floor( q.x / 0.62 + shift );
    float x = ( fract( q.x / 0.62 + shift ) - 0.5 ) * 0.62;
    // There and back again.
    float way = mod( lane, 2.0 ) < 0.5 ? 1.0 : -1.0;
    float lift = sqrt( R * R - x * x );
    float arc = q.y * way + lift;
    vec3 fine = texture2D( uResin, vec2( arc * 3.1, lane * 0.37 + shift + x * 0.10 ) ).rgb;
    vec3 broad = texture2D( uResin, vec2( arc * 0.71 + 0.4, lane * 0.23 + shift + x * 0.16 ) ).rgb;
    vec2 out_ = vec2( x, lift * way ) / R;
    float slope = ( fine.r - 0.5 ) * 0.7 + ( broad.g - 0.5 ) * 0.5;
    // Lanes overlap, so the marks of one fade where the next begins.
    float worked = smoothstep( 0.31, 0.21, abs( x ) );
    return worked * vec3( ( vec2( drive.y, -drive.x ) * out_.x + drive * out_.y ) * slope, ( fine.b - 0.5 ) * 0.45 + ( broad.b - 0.5 ) * 0.9 );
  }
`;

export interface SheetLook {
  /** Colour of the resin itself, linear. */
  body: Color;
  /** How much of the layer behind it hides, seen straight on. */
  density: number;
  rough: number;
  /** Surface texture: long waves left by pouring, then fine orange peel or roller marks. */
  peel: Vector2;
  /** 0 to 1: how much of it is concrete rather than resin. */
  mineral: number;
  /** 0 to 1: how far that concrete is ground, from skin to open stone. */
  ground: number;
  /** 0 to 1: shows the coating's build-up along the cut edge. */
  strata: number;
  /** Brightness of the cut edge of clear resin. */
  edge: number;
  /** 1 for the arcs of a power trowel, -1 for the straight pull of a screed, 0 for neither. */
  trowel: number;
}

export type SheetUniforms = { [K in keyof SheetLook as `u${Capitalize<K>}`]: IUniform<SheetLook[K]> };
export type SheetMaterial = ShaderMaterial & {
  uniforms: SheetUniforms & { uShape: IUniform<Vector4>; uBelow: IUniform<Vector2>; uFront: IUniform<number> };
};

/**
 * `plain` sheets work out themselves what shows through them, so they are drawn as solids and hide what lies behind
 * before it costs anything. So does a `deep` one: clear resin over a bed of quartz, which the eye looks into. A `clear`
 * one bends the picture of all that lies behind it, if there is one, see Glass. Otherwise it is blended with it.
 */
export type SheetKind = "plain" | "deep" | "clear" | "foil";

/** One poured layer: clear film, pigmented epoxy or a slice of polished concrete, by its values alone. */
export function sheetMaterial(options: Options, surfaces: Surfaces, look: SheetLook, shape: Vector4, kind: SheetKind, glass?: Glass) {
  const uniforms: SheetUniforms = {
    uBody: { value: look.body.clone() },
    uDensity: { value: look.density },
    uRough: { value: look.rough },
    uPeel: { value: look.peel.clone() },
    uMineral: { value: look.mineral },
    uGround: { value: look.ground },
    uStrata: { value: look.strata },
    uEdge: { value: look.edge },
    uTrowel: { value: look.trowel },
  };
  const made = material(
    /* glsl */ `
    #define LOOKS 2
    ${pour}
    uniform vec3 uBody;
    uniform float uDensity;
    uniform float uRough;
    uniform vec2 uPeel;
    uniform float uMineral;
    uniform float uGround;
    uniform float uStrata;
    uniform float uEdge;
    uniform float uTrowel;
    /** Corner cut, foot and height of this sheet. Then its top: -1 is open quartz, 1 takes the highlight. */
    uniform vec4 uShape;
    /** The slab under it: corner cut and height of its top. */
    uniform vec2 uBelow;
    uniform sampler2D uLayers;
    uniform sampler2D uQuartz;
    uniform sampler2D uSkin;
    uniform sampler2D uOpen;
    #ifdef FOIL
      uniform sampler2D uFoil;
    #endif

    vec3 stoneAt( vec2 plan, float lod ) {
      vec3 stone = mix( textureLod( uSkin, plan, lod ).rgb, textureLod( uOpen, plan, lod ).rgb, uGround );
      return stone * ( 0.62 + 0.55 * stone.g );
    }

    ${trowel}

    #ifdef DEEP
      /** How much of red, green and blue a metre of the resin swallows. Little by little everything turns to dark navy. */
      const vec3 SMOKE = vec3( 5.0, 4.3, 3.6 );
      /**
       * The look into clear resin, along a ray that already runs inside: it ends on quartz. Each face of a grain takes
       * the light its own way, and those of clear crystals flash when they turn a lamp towards the eye.
       */
      vec3 inside( vec3 p, vec3 d, float foot, float crown, float blur, vec3 light ) {
        float way = max( p.y - foot, 0.0 ) / max( - d.y, 0.1 );
        vec2 q = p.xz + d.xz * way;
        // The walls throw the look back, as the sides of an aquarium do.
        q -= 2.0 * sign( q ) * max( abs( q ) - HALF * uLayer.w, 0.0 );
        q -= max( q.x + q.y - ( HALF.x + HALF.y - uShape.x ) * uLayer.w, 0.0 );
        vec3 grain = texture2D( uQuartz, q / ${TILE}, blur + uFine ).rgb;
        vec2 lean = grain.rg * 2.0 - 1.0;
        vec3 m = vec3( lean.x, sqrt( max( 1.0 - dot( lean, lean ), 0.04 ) ), lean.y );
        // Most of it is dark. A few pale crystals stand out.
        float tone = 1.1 * grain.b * grain.b * grain.b;
        vec3 at = vec3( q.x, foot, q.y );
        // Light runs steeper inside than outside, so the faces differ less.
        vec3 bed = tone * received( at, normalize( vec3( m.x * 0.667, m.y, m.z * 0.667 ) ) );
        vec3 r = reflect( d, m );
        vec2 out_ = r.xz * 1.5;
        float flat_ = dot( out_, out_ );
        if ( r.y > 0.0 && flat_ < 0.96 ) bed += lamps( at, vec3( out_.x, sqrt( 1.0 - flat_ ), out_.y ), 0.2 ) * 0.05 * smoothstep( 0.03, 0.3, tone );
        vec3 veil = exp( - SMOKE * ( way + 1.12 * ( crown - foot ) ) );
        return bed * veil + uBody * light * ( 1.0 - veil );
      }
    #endif

    #ifdef GLASS
      uniform sampler2D uThrough;
      uniform vec2 uLook;
      uniform mat4 uEye;
      uniform vec2 uNext;
      ${stretch}
    #endif

    #ifdef CLEAR
      const float SAWN_HAZE = 3.5;
      /**
       * Where a ray ends that has left the plate: in the picture of what lies behind, or in the lights of the hall.
       * The surface it left by scatters it over "haze" halvings of that picture.
       */
      vec3 beyond( vec3 p, vec3 d, float haze ) {
        #ifndef GLASS
          return seen( p, d, 0.12, 1.0 );
        #else
        if ( d.y > -0.04 ) return seen( p, d, haze > 0.0 ? 0.42 : 0.12, 1.0 );
        vec3 q = p + d * min( max( p.y - uNext.y, 0.0 ) / - d.y, 4.0 );
        if ( inset( q.xz, uNext.x ) < 0.0 ) q = p + d * min( p.y / - d.y, 7.0 );
        vec4 c = uEye * vec4( q, 1.0 );
        return stretch( textureLod( uThrough, clamp( c.xy / c.w * 0.5 + 0.5, 0.002, 0.998 ), haze ).rgb );
        #endif
      }

      /**
       * The way of a ray through a clear plate. What enters through the top leaves through the underside, a little
       * aside. What enters through an edge is trapped between both and bounces on until a far edge lets it out.
       */
      vec3 plate( vec3 p, vec3 d, float foot, float tall, float apart ) {
        vec3 centre = vec3( 0.0, foot + 0.5 * tall, 0.0 );
        vec3 o = p - centre;
        vec3 half_ = vec3( HALF.x, 0.5 * tall / uLayer.w, HALF.y ) * uLayer.w;
        float corner = ( HALF.x + HALF.y - uShape.x ) * 0.70711 * uLayer.w;
        float way = 0.0;
        float haze = 0.0;
        float lost = 0.0;
        float kept = 1.0;
        vec3 light = vec3( 0.0 );
        for ( int i = 0; i < 3; i ++ ) {
          vec3 s = vec3( d.x < 0.0 ? -1.0 : 1.0, d.y < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0 );
          vec3 t = max( ( s * half_ - o ) / ( d + s * 1e-5 ), 0.0 );
          float lean = ( d.x + d.z ) * 0.70711;
          float cut = lean > 1e-4 ? max( ( corner - ( o.x + o.z ) * 0.70711 ) / lean, 0.0 ) : 1e4;
          float wall = min( min( t.x, t.z ), cut );
          vec3 m = wall == cut ? vec3( 0.70711, 0.0, 0.70711 ) : wall == t.x ? vec3( s.x, 0.0, 0.0 ) : vec3( 0.0, 0.0, s.z );
          bool steep = abs( d.y ) > 0.745;
          if ( steep && t.y <= wall ) { wall = t.y; m = vec3( 0.0, s.y, 0.0 ); }
          way += wall;
          o.xz += d.xz * wall;
          if ( steep ) o.y += d.y * wall;
          else {
            // Up and down between top and underside, folded into one step.
            lost = smoothstep( 0.3, 1.2, abs( d.y ) * wall / tall );
            float u = ( o.y + d.y * wall ) / tall + 0.5;
            float k = floor( u );
            u -= k;
            if ( mod( k, 2.0 ) > 0.5 ) { u = 1.0 - u; d.y = - d.y; }
            o.y = ( u - 0.5 ) * tall;
          }
          vec3 out_ = refract( d, - m, 1.5 );
          if ( m.y == 0.0 ) {
            // The sides are sawn, which scatters what they let out. Clear, the far ones would glitter with single grains.
            haze = SAWN_HAZE;
            // Polished, they would throw back what meets them at a flat angle, and every number of bounces would end in a hard line.
            vec3 aside = 1.5 * ( d - m * dot( d, m ) );
            float most = length( aside );
            if ( most > 0.94 ) out_ = aside * ( 0.94 / most ) + m * 0.341;
            kept = 1.0 - 0.62 * smoothstep( 0.35, 1.45, most );
          }
          if ( dot( out_, out_ ) > 0.0 ) {
            // Where it lies on the next resin there is no surface to bend at.
            light = beyond( o + centre, m.y == 0.0 ? out_ : normalize( mix( d, out_, apart ) ), haze );
            // After a few turns between top and underside, scattered light leaves a side upwards as much as downwards.
            if ( m.y == 0.0 && lost > 0.0 ) light = mix( light, beyond( o + centre, vec3( out_.x, - out_.y, out_.z ), haze ), 0.5 * lost );
            break;
          }
          d = reflect( d, m );
        }
        // Light that has entered through the top wanders to the edges, which glow faintly in the colour of the resin.
        return light * kept * exp( - way * vec3( 0.95, 0.74, 0.60 ) ) + vec3( 0.0105, 0.0150, 0.0230 ) * uPower * ( 1.0 - exp( - way * 1.3 ) );
      }
    #endif

    /** What shows through a smoked sheet: the slab below, softer the further away it is. */
    vec3 below( vec3 p, vec3 v, float haze ) {
      float t = max( p.y - uBelow.y, 0.0 ) / max( v.y, 0.12 );
      vec2 q = p.xz - v.xz * t;
      float spread = 0.0006 + t * haze;
      vec3 stone = stoneAt( ( q + HALF ) / ( 2.0 * HALF ), clamp( log2( spread * 0.86 * float( textureSize( uSkin, 0 ).x ) ), 0.0, 9.0 ) );
      float on = onSlab( q, uBelow.x, spread, spread );
      return mix( vec3( 0.0035, 0.0040, 0.0050 ) * uPower, stone * received( vec3( q.x, uBelow.y, q.y ), vec3( 0.0, 1.0, 0.0 ) ) * 0.62, on );
    }

    void main() {
      vec3 cut = normalize( vNormal );
      vec3 g = cut;
      vec3 p = vWorld;
      vec3 v = normalize( cameraPosition - p );
      vec3 poured = uFront < 8.0 ? pour( p, g, v, uShape.x, uLayer.y + uShape.y + uShape.z, uShape.z ) : vec3( 0.0 );
      float fresh = poured.x;
      vec2 at = p.xz / uLayer.w;
      float y = p.y - uLayer.y;
      float face = smoothstep( 0.55, 0.97, cut.y );

      vec3 fine = texture2D( uResin, at * 5.3 ).rgb;
      // A second look, turned and at another size, or concrete would show the tile as a weave.
      if ( uMineral > 0.0 ) fine = mix( fine, texture2D( uResin, vec2( at.x * 0.82 - at.y * 0.57, at.x * 0.57 + at.y * 0.82 ) * 3.7 ).rgb, 0.6 );
      vec3 broad = texture2D( uResin, at * 0.43 + 0.31 ).rgb;
      vec2 slope = ( ( fine.rg - 0.5 ) * uPeel.y + ( broad.rg - 0.5 ) * uPeel.x );
      #ifdef FOIL
        // Off the roll it lies creased.
        slope = ( broad.rg - 0.5 ) * uPeel.x + ( read( uFoil, at * 0.62 + vec2( 0.13, 0.31 ) ).rg - 0.5 ) * uPeel.y;
      #endif
      // Two passes of the trowel, one across the other, as on site.
      vec3 marks = vec3( 0.0 );
      if ( uTrowel > 0.0 ) {
        marks = mix( trowelled( at, vec2( 0.8, 0.6 ), 0.13 ), trowelled( at, vec2( -0.5, 0.866 ), 0.41 ), smoothstep( 0.42, 0.58, broad.b ) ) * uTrowel * face;
        slope += marks.xy * 0.034;
        marks.z += ( broad.r - 0.5 ) * 0.5;
      } else if ( uTrowel < 0.0 ) {
        vec2 pull = vec2( dot( at, vec2( COURSE.y, -COURSE.x ) ), dot( at, COURSE ) );
        // Three sets, so they never come at even steps.
        vec3 lines = ( texture2D( uResin, pull * vec2( 1.7, 0.045 ) ).rgb + texture2D( uResin, pull * vec2( 4.3, 0.07 ) + 0.4 ).rgb + texture2D( uResin, pull * vec2( 11.3, 0.11 ) + 0.7 ).rgb - 1.5 ) * vec3( 0.7, 0.7, 0.5 );
        marks = vec3( vec2( COURSE.y, -COURSE.x ) * lines.r, lines.b * 0.3 ) * -uTrowel * face;
        slope += marks.xy * 0.034;
      }
      if ( uMineral < 0.99 ) {
        // Poured resin draws itself together at its rim, so lights bend there long before the edge.
        vec4 room = exp( - vec4( HALF - at, HALF + at ) * 85.0 );
        float corner = exp( - ( HALF.x + HALF.y - uShape.x - at.x - at.y ) * 0.70711 * 85.0 );
        slope += ( room.xy - room.zw + corner * 0.70711 ) * 0.05 * face * ( 1.0 - uMineral );
      }
      vec3 n = normalize( g + vec3( slope.x, 0.0, slope.y ) * ( 0.35 + 0.65 * face ) );
      // A rounded edge can bend by a lot within one pixel. It then mirrors everything on its way, as a
      // rougher one does. Without this, thin edges would break into pearls.
      vec3 bx = dFdx( vBend ), by = dFdy( vBend );
      float soft = min( ( dot( bx, bx ) + dot( by, by ) ) * 0.25, 0.16 );
      // The lower edge turns into shadow. Thinner than a pixel, that turn would come and go in dots, so it is left out.
      if ( n.y < 0.0 ) n = normalize( vec3( n.x, n.y * ( 1.0 - soft / 0.16 ), n.z ) );
      float rough = uRough * ( 0.82 + 0.36 * broad.b );

      // Colour of the body: resin with drifting pigment, or ground concrete.
      vec3 body = uBody * ( 0.72 + 0.56 * broad.b );
      vec2 flat_ = normalize( cut.xz + 1e-5 );
      float run = dot( at, vec2( flat_.y, -flat_.x ) );
      vec2 plan = poured.y > 0.3 ? vec2( dot( at, vec2( COURSE.y, -COURSE.x ) ), y ) : cut.y > 0.6 ? at : vec2( run, y );
      plan = ( plan + HALF ) / ( 2.0 * HALF );
      vec3 stone = mix( read( uSkin, plan ).rgb, read( uOpen, plan ).rgb, uGround );
      stone *= 0.62 + 0.55 * stone.g;
      // Polishing closes the pores: stone turns deeper and richer.
      stone = mix( stone, stone * stone * 1.7 + stone * 0.22, 1.0 - smoothstep( 0.12, 0.5, uRough ) );
      body = mix( body, stone, uMineral );
      rough = mix( rough, uRough * ( 1.18 - 0.5 * stone.g ), uMineral );
      // Where the blades pressed harder, the skin is darker and closer to a mirror.
      body *= 1.0 - 0.95 * marks.z;
      rough *= 1.0 - 0.7 * marks.z;
      // Open quartz does not mirror the lights. Each of its faces has its own slope.
      float bed = uStrata * max( -uShape.w, 0.0 ) * face;
      if ( bed > 0.0 ) {
        vec3 grain = read( uQuartz, at / ${TILE} ).rgb;
        vec2 lean = grain.rg * 2.0 - 1.0;
        n = normalize( mix( n, vec3( lean.x, sqrt( max( 1.0 - dot( lean, lean ), 0.04 ) ), lean.y ), bed * 0.8 ) );
        body = mix( body, vec3( grain.b * grain.b * grain.b * 0.9 ), bed );
        rough = mix( rough, 0.5, bed );
      }

      // Cut edge of the coating: its build-up.
      vec3 layers = read( uLayers, vec2( run, 1.0 - y / ${coat.tall} ) ).rgb * 0.72;
      body = mix( body, layers, uStrata * ( 1.0 - face ) );
      // A saw leaves it satin.
      #ifdef DEEP
        const float SAWN = 0.14;
      #else
        const float SAWN = 0.42;
      #endif
      rough = mix( rough, mix( 0.24, SAWN, uStrata ), ( 1.0 - uMineral ) * ( 1.0 - smoothstep( 0.0, 0.35, cut.y ) ) );
      // Cut edge of a deep body of resin: the blade leaves fine arcs, which scatter some light, and opens a bubble here and there.
      float sawn = ( 1.0 - uMineral ) * ( 1.0 - uStrata ) * step( 0.99, uDensity ) * ( 1.0 - smoothstep( 0.0, 0.35, abs( cut.y ) ) );
      // Around a corner there is no straight line to follow.
      sawn *= 1.0 - smoothstep( 1e-5, 2e-4, soft );
      if ( sawn > 0.0 ) {
        vec3 along = vec3( flat_.y, 0.0, -flat_.x );
        float up = y - uShape.y;
        float swing = run + up * ( 0.3 + 1.4 * up );
        // Two sets of teeth, so the marks never repeat at even steps.
        vec3 arcs = mix( texture2D( uResin, vec2( swing * 11.0, 0.37 + up * 0.4 ) ).rgb, texture2D( uResin, vec2( swing * 29.0, 0.71 + up * 0.7 ) ).rgb, 0.55 );
        body = mix( body, body * 1.6 + vec3( 0.0080, 0.0088, 0.0104 ) * ( 0.25 + 0.5 * arcs.b + 0.5 * broad.g ), sawn );
        n = normalize( n + along * ( arcs.r - 0.5 ) * ( 0.12 + 0.22 * broad.r ) * sawn );
        vec2 spot = vec2( run, up ) * 24.0;
        vec2 cell = floor( spot );
        vec3 dice = fract( sin( vec3( dot( cell, vec2( 127.1, 311.7 ) ), dot( cell, vec2( 269.5, 183.3 ) ), dot( cell, vec2( 419.2, 371.9 ) ) ) ) * 43758.5453 );
        vec2 from = fract( spot ) - 0.3 - 0.4 * dice.xy;
        float size = 0.05 + 0.13 * dice.z * dice.z * dice.z;
        float px = fwidth( spot.x );
        float hole = sawn * step( 0.6, fract( dice.x * 7.3 + dice.y * 3.1 ) ) * smoothstep( 0.8, 0.3, px / size ) * ( 1.0 - smoothstep( size * 0.75, size + px * 0.7, length( from ) ) );
        // Inside it is as smooth as the resin was cast, and its lower rim looks up at the lamps.
        n = normalize( n - ( along * from.x + vec3( 0.0, 1.0, 0.0 ) * from.y ) / size * hole );
        body *= 1.0 - 0.75 * hole;
        rough = mix( rough, 0.17, hole );
      }
      // Fresh resin is a mirror, and concrete is ground wet. Both dry to their own finish.
      rough = mix( rough, min( rough, mix( 0.2, 0.05, uWild ) ), fresh );
      body *= 1.0 - 0.35 * fresh * uMineral;

      rough = sqrt( sqrt( pow( rough, 4.0 ) + soft ) + poured.z );
      vec3 r = reflect( -v, n );
      float facing = max( dot( n, v ), 0.0 );
      float shine = fresnel( 0.043, facing ) * ( 1.0 - rough * 0.5 );
      // Shadows are lost on dark resin.
      vec3 light = uMineral > 0.01 || bed > 0.0 ? received( p, n ) : lit( p, n );
      vec4 over = between( p, r, rough );
      vec3 mirror = hall( p, r, rough, facing );
      if ( g.y < 0.995 || soft > 1e-6 ) mirror += lamps( p, r, rough );
      mirror = mirror * over.x + over.yzw;

      float solid = max( uMineral, smoothstep( 0.8, 1.0, uDensity ) );
      vec3 colour = body * light * solid;
      float density = 1.0;
      #ifdef DEEP
        if ( uStrata > 0.0 ) {
          float foot = uLayer.y + ${coat.bed};
          vec3 inner = inside( p, refract( -v, n, 0.667 ), foot, uLayer.y + uShape.y + uShape.z, mix( 1.2, 0.0, face ), light );
          colour = mix( colour, inner * ( 1.0 - shine ), uStrata * smoothstep( ${coat.bed - 0.003}, ${coat.bed + 0.002}, y ) );
        }
      #endif
      #ifdef GLASS
      if ( solid < 0.999 ) {
        // The plate has two faces, and each of them mirrors the lights: the far one a little aside.
        float apart = smoothstep( 0.004, 0.09, uLayer.y - uNext.y );
        // The bend at the rim turns lights a long way, but what lies behind the plate hardly at all.
        vec3 d = refract( -v, normalize( mix( n, g, 0.8 * face ) ), 0.667 );
        // The blade leaves fine upright marks on a side.
        float kerf = 0.6 * texture2D( uResin, vec2( run * 9.0, y * 0.8 + 0.2 ) ).b + 0.4 * texture2D( uResin, vec2( run * 31.0, y * 1.7 + 0.6 ) ).b;
        vec3 through;
        if ( soft < 2e-5 && face > 0.5 ) through = plate( p, d, uLayer.y, uShape.z, apart );
        else if ( soft < 2e-5 ) {
          // The saw leaves the edge satin. It gathers looks from all around, over the width of a pixel too, so the far walls melt into each other.
          through = vec3( 0.0 );
          vec3 along = vec3( flat_.y, 0.0, -flat_.x );
          vec3 dx = dFdx( vWorld ), dy = dFdy( vWorld );
          for ( int i = 0; i < 12; i ++ ) {
            float a = float( i ) * 2.39996 + uLook.x, b = sqrt( ( float( i ) + uLook.y ) / 12.0 );
            vec2 to = vec2( cos( a ), sin( a ) ) * b;
            vec3 m = normalize( n + along * to.x * 0.36 + vec3( 0.0, to.y * 0.2, 0.0 ) );
            through += min( plate( p + dx * to.y * 0.5 + dy * to.x * 0.5, refract( -v, m, 0.667 ), uLayer.y, uShape.z, apart ), 2.0 ) / 12.0;
          }
          // Its light comes in from above and gets lost on the way down.
          float rise = clamp( y / uShape.z, 0.0, 1.0 );
          through *= mix( 0.34, 1.25, rise * rise * ( 1.5 - 0.5 * rise ) ) * ( 0.62 + 0.76 * kerf );
        } else {
          // Within one pixel of a rounded edge the look sweeps over half the hall.
          through = vec3( 0.0 );
          for ( int i = 0; i < 4; i ++ ) {
            vec3 m = normalize( n + bx * ( float( i & 1 ) - 0.5 ) * 0.5 + by * ( float( i >> 1 ) - 0.5 ) * 0.5 );
            through += min( plate( p, refract( -v, m, 0.667 ), uLayer.y, uShape.z, apart ), 3.0 ) * 0.25;
          }
          // Far away the whole edge is thinner than a pixel. There the look goes straight on.
          through = mix( through, beyond( p, -v, 0.0 ), smoothstep( 0.004, 0.04, soft ) );
        }
        through *= ( 1.0 - shine ) * ( 1.0 - 0.06 * apart );
        if ( face > 0.0 ) through += hall( p + vec3( d.x, 0.0, d.z ) * 2.0 * uShape.z / max( - d.y, 0.5 ), r, rough + 0.02, facing ) * shine * 0.8 * apart * face * ( 1.0 - shine );
        colour = mix( through + uBody * light * uDensity, colour, solid );
      }
      #else
      if ( solid < 0.999 ) {
        // Looking along a film means looking through more of it.
        float passes = pow( 1.0 - min( uDensity, 0.999 ), 1.0 / max( facing, 0.22 ) );
        float smoked = smoothstep( 0.12, 0.4, uDensity );
        vec3 resin = body * light * ( 1.0 - passes );
        if ( face > 0.0 ) {
          // The underside mirrors the lights once more.
          mirror *= 1.0 + ( 1.0 - smoked ) * 0.8 * passes * face;
          resin += below( p, v, uRough * 0.07 ) * passes * smoked * face;
        }
        vec3 edge = vec3( 0.0 );
        if ( face < 1.0 ) {
          float tall = clamp( ( y - uShape.y ) / uShape.z, 0.0, 1.0 );
          // Brightest along both rims, darker between them, with faint marks of the saw.
          float pipe = 0.16 + 0.84 * smoothstep( 0.5, 1.0, tall ) + 0.40 * smoothstep( 0.30, 0.0, tall );
          pipe *= 0.78 + 0.3 * texture2D( uResin, vec2( run * 2.7, 0.2 ) ).b + 0.14 * texture2D( uResin, vec2( run * 19.0, y * 1.3 ) ).g;
          edge = vec3( 0.30, 0.335, 0.38 ) * uEdge * pipe * light * 0.7 * smoked;
          #ifdef CLEAR
            if ( smoked < 1.0 ) edge += plate( p, refract( -v, n, 0.667 ), uLayer.y, uShape.z, 1.0 ) * ( 1.0 - shine ) * ( 1.0 - smoked );
          #endif
        }
        colour = mix( mix( edge, resin, face ), colour, solid );
        float veil = mix( 1.0 - passes * ( 1.0 - shine ) * ( 1.0 - shine ), 1.0, smoked );
        density = mix( mix( 1.0, veil, face ), 1.0, solid );
      }
      #endif

      #ifdef FOIL
        // A film has no edge that could shine.
        mirror *= mix( 0.12, 1.0, face );
      #endif
      colour += mirror * shine;
      // Machines carry a line of light along the front.
      if ( uFront < 8.0 ) {
        float line = behind( p.xz, uFront ) - 0.012;
        colour += vec3( 0.88, 0.94, 1.0 ) * ( 1.0 - uWild ) * ( exp( -line * line / 0.00005 ) * 0.9 + exp( -abs( line ) * 14.0 ) * 0.05 );
      }
      colour = colour * uDim + picked( at, uShape.x, uShape.y + uShape.z - y, 0.0016, cut, v ) * max( uShape.w, 0.0 );
      gl_FragColor = vec4( colour, density );
      ${expose}
    }`,
    options,
    {
      ...uniforms,
      uShape: { value: shape },
      uFront: { value: 9 },
      uBelow: { value: new Vector2( 0.5, 0.44 ) },
      uResin: { value: surfaces.resin },
      uLayers: { value: surfaces.strata },
      uQuartz: { value: surfaces.quartz },
      uSkin: { value: surfaces.top },
      uOpen: { value: surfaces.polished },
      ...(kind === "foil" && { uFoil: { value: surfaces.foil } }),
      ...glass?.uniforms,
    },
    { blend: kind === "clear" && !glass, defines: { ...(kind !== "plain" && { [kind.toUpperCase()]: "" }), ...(glass && { GLASS: "" }) } },
  );
  return made as SheetMaterial;
}

/** Broadcast quartz on the open step of the coating. */
export function quartzMaterial(options: Options, foot: number) {
  return material(
    /* glsl */ `
    varying float vSeed;
    uniform float uFoot;
    void main() {
      vec3 facet = normalize( cross( dFdx( vWorld ), dFdy( vWorld ) ) );
      vec3 n = normalize( mix( facet, normalize( vNormal ), 0.35 ) );
      vec3 v = normalize( cameraPosition - vWorld );
      float tone = vSeed < 0.46 ? 0.035 : vSeed < 0.72 ? 0.08 : vSeed < 0.91 ? 0.17 : 0.40;
      vec3 body = tone * ( 0.7 + 0.6 * fract( vSeed * 57.0 ) ) * mix( vec3( 0.94, 0.98, 1.06 ), vec3( 1.04, 1.0, 0.94 ), fract( vSeed * 91.0 ) );
      // One grain in three is a clear crystal with flat faces. It flashes when a face turns a lamp towards the eye.
      bool crystal = fract( vSeed * 13.7 ) > 0.66;
      vec3 r = reflect( -v, crystal ? facet : n );
      float finish = crystal ? 0.13 : 0.3;
      float deep = smoothstep( uLayer.y + uFoot - 0.003, uLayer.y + uFoot + 0.013, vWorld.y );
      float facing = max( dot( n, v ), 0.0 );
      vec3 colour = body * received( vWorld, n ) * mix( 0.22, 1.0, deep );
      colour += seen( vWorld, r, finish, facing ) * fresnel( 0.05, facing ) * deep * between( vWorld, r, finish ).x;
      gl_FragColor = vec4( colour * uDim, 1.0 );
      ${expose}
    }`,
    options,
    { uFoot: { value: foot }, uFront: { value: 9 } },
    { defines: { RAIN: "" } },
  );
}

/**
 * Dark polished floor under the model. It mirrors the hall lights and everything that stands or floats above it.
 * Small things that lie on it are drawn upside down beneath it. They leave no alpha, and shine through there.
 */
export function groundMaterial(options: Options, surfaces: Surfaces, atlas: { rows: Vector4; scale: number }, front: IUniform<number>) {
  const made = material(
    /* glsl */ `
    uniform sampler2D uSides;
    uniform vec4 uRows;
    uniform float uScale;
    uniform sampler2D uResin;
    uniform sampler2D uOpen;
    /** How far the slab has been cast. */
    uniform float uFront;
    void main() {
      vec3 p = vWorld;
      vec3 v = normalize( cameraPosition - p );
      float away = length( p.xz );
      vec3 drift = texture2D( uResin, p.xz * 0.21 ).rgb;
      vec3 n = normalize( vec3( ( drift.r - 0.5 ) * 0.006, 1.0, ( drift.g - 0.5 ) * 0.006 ) );
      vec3 r = reflect( -v, n );
      r.y = abs( r.y );
      // It is ground concrete too, dyed black. Its stones take a higher polish than the paste between them.
      vec2 px = dFdx( p.xz ), py = dFdy( p.xz );
      float texels = sqrt( abs( px.x * py.y - px.y * py.x ) ) * float( textureSize( uOpen, 0 ).x ) / ( 2.0 * HALF.x );
      vec3 stone_ = textureLod( uOpen, mat2( 0.82, 0.57, -0.57, 0.82 ) * p.xz / ( 2.0 * HALF ) + 0.5, max( log2( texels ) + 0.4 + uFine, 0.0 ) ).rgb;
      float stones = dot( stone_, vec3( 0.333 ) );
      float rough = 0.205 + 0.07 * drift.b - 0.16 * stones;
      float facing = max( dot( n, v ), 0.0 );
      // Seen flat, a rough floor mirrors less than a smooth one.
      float shine = fresnel( 0.04, facing ) * ( 0.62 + 0.38 * smoothstep( 0.1, 0.5, facing ) );

      vec3 o = toRig( p );
      vec3 up_ = vec3( 0.0, 1.0, 0.0 );
      vec3 pool = WHITE * KEY * lamp( KEY_AT - o, up_, KEY_TO ) + COOL * RIM * lamp( RIM_AT - o, up_, RIM_TO );
      vec3 colour = vec3( 0.0054, 0.0063, 0.0083 ) * ( 0.2 + 0.4 * drift.b + 2.6 * stones ) * pool * uPower;
      vec4 over = between( p, r, rough );
      // The model stands in its own light. The lamps of the hall lie on the floor only as a faint trace.
      vec3 mirror = hall( p, r, rough, facing ) * vec3( 0.42, 0.47, 0.55 ) * over.x + over.yzw;

      // Where does the reflected ray meet the slab?
      vec3 s = vec3( p.xz, ( HALF.x + HALF.y - uLayer.x - p.x - p.z ) * 0.70711 );
      vec3 dir = vec3( r.xz, ( r.x + r.z ) * 0.70711 );
      vec2 ta = ( -HALF - s.xy ) / dir.xy, tb = ( HALF - s.xy ) / dir.xy;
      vec2 lo = min( ta, tb ), hi = max( ta, tb );
      float td = s.z / dir.z;
      float enter = max( lo.x, lo.y ), leave = min( hi.x, hi.y );
      float gap = dir.z < 0.0 ? td - enter : -1.0;
      float turn = lo.x - lo.y;
      if ( dir.z < 0.0 ) enter = max( enter, td ); else leave = min( leave, td );
      float rise = max( r.y, 0.02 );
      leave = min( leave, ( uLayer.y + uLayer.z ) / rise );
      float outline = enter;
      enter = max( enter, uLayer.y / rise );
      float blur = 0.004 + max( enter, 0.0 ) * 0.10;
      // Seen from above: how far inside the outline of the slab the ray passes. It softens on its way there and back.
      vec2 past_ = normalize( vec2( - r.z, r.x ) );
      vec4 corners = vec4( dot( past_, -HALF ), dot( past_, vec2( HALF.x, -HALF.y ) ), dot( past_, vec2( -HALF.x, HALF.y ) ), dot( past_, vec2( HALF.x, HALF.y - uLayer.x ) ) );
      float last = dot( past_, vec2( HALF.x - uLayer.x, HALF.y ) );
      float from = min( min( min( corners.x, corners.y ), min( corners.z, corners.w ) ), last );
      float to_ = max( max( max( corners.x, corners.y ), max( corners.z, corners.w ) ), last );
      float at = dot( past_, p.xz );
      float hit = outline > -0.02 ? smoothstep( -blur, blur, min( at - from, to_ - at ) ) * smoothstep( -blur, blur, uLayer.y + uLayer.z - rise * enter ) : 1.0;
      // Under a slab that floats, the ray has to reach its underside before it is out again.
      if ( enter > outline + 0.001 ) hit *= smoothstep( -blur * 0.4, blur, leave - enter );
      if ( hit > 0.0 ) {
        vec3 q = p + r * max( enter, 0.0 );
        hit *= arrived( q.xz, uFront, 0.12 + blur );
        // Corners soften with distance too, so each face fades into the next.
        float broken = smoothstep( -blur * 1.6, blur * 1.6, gap );
        vec3 out_ = turn > 0.0 ? vec3( -sign( r.x ), 0.0, 0.0 ) : vec3( 0.0, 0.0, -sign( r.z ) );
        float side = out_.z > 0.5 ? q.x + HALF.x : out_.z < -0.5 ? HALF.x - q.x : out_.x > 0.5 ? 0.51 - q.z : q.z + HALF.y;
        float row = out_.z > 0.5 ? uRows.y : out_.z < -0.5 ? uRows.x : out_.x > 0.5 ? uRows.w : uRows.z;
        float up = q.y - uLayer.y;
        vec2 uv = vec2( side * uScale + 0.006, row + ( uLayer.z - up ) * uScale );
        float lod = clamp( log2( 1.0 + blur * 0.34 * float( textureSize( uSides, 0 ).x ) ), 0.0, 8.0 );
        vec3 stone = textureLod( uSides, uv, lod ).rgb;
        stone = mix( stone * ( 0.62 + 0.55 * stone.g ), vec3( 0.07 ), broken );
        vec3 lean = normalize( mix( mix( vec3( 0.0, 0.0, -sign( r.z ) ), vec3( -sign( r.x ), 0.0, 0.0 ), smoothstep( -blur, blur, turn ) ), vec3( 0.70711, 0.0, 0.70711 ), broken ) );
        vec3 slab = stone * received( vec3( q.x, max( q.y, 0.0 ), q.z ), lean ) * ( 0.55 + 0.45 * smoothstep( -0.02, 0.26, up ) );
        // The floor is waxed. The model stands on its own picture.
        mirror = mix( mirror, slab * 1.9, hit );
      }
      colour += mirror * shine;
      // The hall falls away into the dark.
      colour *= exp( -max( away - 1.7, 0.0 ) * 0.32 );
      gl_FragColor = vec4( colour * uDim, 1.0 );
      ${expose}
      gl_FragColor.a = shine;
    }`,
    options,
    {
      uSides: { value: surfaces.sides },
      uRows: { value: atlas.rows },
      uScale: { value: atlas.scale },
      uResin: { value: surfaces.resin },
      uOpen: { value: surfaces.polished },
      uFront: front,
    },
  );
  Object.assign(made, { transparent: true, blending: CustomBlending, blendSrc: DstAlphaFactor, blendDst: SrcAlphaFactor });
  return made;
}
