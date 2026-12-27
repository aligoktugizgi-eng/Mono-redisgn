import { Color, ShaderMaterial, Vector2, Vector4, type IUniform, type Texture } from "three";
import { expose } from "../lens";
import { studio } from "./studio";

export interface Surfaces {
  sides: Texture;
  sidesDetail: Texture;
  top: Texture;
  topDetail: Texture;
  /** The same concrete ground right through the paste, so every stone shows. */
  polished: Texture;
  strata: Texture;
  resin: Texture;
}

/** Values every material reads, so one assignment per frame drives the whole studio. */
export interface Shared {
  uRig: IUniform<Vector2>;
  uPower: IUniform<number>;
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
  #ifdef USE_UV
    varying vec2 vUv;
  #endif
  #ifdef USE_INSTANCING
    varying float vSeed;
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
    vWorld = world.xyz;
    // Layers change thickness, so normals need the inverse scale.
    mat3 m = mat3( modelMatrix );
    vNormal = normalize( m * ( facing / vec3( dot( m[ 0 ], m[ 0 ] ), dot( m[ 1 ], m[ 1 ] ), dot( m[ 2 ], m[ 2 ] ) ) ) );
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const varyings = /* glsl */ `
  centroid varying vec3 vWorld;
  centroid varying vec3 vNormal;
  uniform vec4 uLayer;
  uniform float uDim;
  uniform float uGlow;
  uniform float uScan;
`;

/** The picked layer gets a fine line of light along its upper edge and one pass of the levelling laser. */
const focus = /* glsl */ `
  vec3 picked( vec2 at, float cut, float below, float width ) {
    // Zero in the middle of the rounded edge, growing across the top and down the side alike.
    // The pixel size is taken before the sign is dropped, or the line would break up where it crosses zero.
    float across = inset( at, cut ) - below;
    float px = max( fwidth( across ), 1e-4 );
    float rim = abs( across );
    float line = 1.0 - smoothstep( width, max( width, px * 0.4 ) + px * 1.2, rim );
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
  /** Colour of its cut edge in a mirror. */
  brink: Color;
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
    defines: { ABOVE: above.length, ...more.defines },
    uniforms: { ...shared, ...own, ...(above.length ? overhead : {}), ...uniforms },
    vertexShader: vertex,
    fragmentShader: varyings + studio + focus + fragmentShader,
    // Light is added at full strength while the body lets the layer behind shine through.
    ...(more.blend ? { transparent: true, premultipliedAlpha: true } : {}),
  });
}

/** Sawn and broken concrete. Both share one shader and differ in their picture. */
export function concreteMaterial(options: Options, colour: Texture, detail: Texture, side: boolean) {
  return material(
    /* glsl */ `
    uniform sampler2D uColour;
    uniform sampler2D uDetail;
    varying vec2 vUv;
    void main() {
      vec3 base = texture2D( uColour, vUv ).rgb;
      base *= 0.62 + 0.55 * dot( base, vec3( 0.333 ) );
      vec2 slope = texture2D( uDetail, vUv ).rg * 2.0 - 1.0;
      vec3 g = normalize( vNormal );
      #ifdef SIDE
        vec3 along = normalize( vec3( g.z, 1e-4, -g.x ) );
        vec3 n = normalize( along * slope.x + vec3( 0.0, slope.y, 0.0 ) + g * sqrt( max( 1.0 - dot( slope, slope ), 0.02 ) ) );
      #else
        vec3 n = normalize( vec3( slope.x, 1.0, -slope.y ) );
      #endif
      vec3 colour = base * received( vWorld, n );
      // The slab stands on a dark floor, so its foot loses light.
      #ifdef SIDE
        colour *= 0.55 + 0.45 * smoothstep( -0.02, 0.26, vWorld.y - uLayer.y );
      #endif
      vec2 at = vWorld.xz / uLayer.w;
      float corner = smoothstep( 0.02, 0.10, ( HALF.x + HALF.y - uLayer.x - at.x - at.y ) * 0.70711 );
      colour = colour * uDim + picked( at, uLayer.x, uLayer.y + uLayer.z - vWorld.y, 0.0016 ) * corner;
      gl_FragColor = vec4( colour, 1.0 );
      ${expose}
    }`,
    options,
    { uColour: { value: colour }, uDetail: { value: detail } },
    { defines: { USE_UV: "", ...(side ? { SIDE: "" } : {}) } },
  );
}

/** Drawn steel wire. */
export function steelMaterial(options: Options) {
  return material(
    /* glsl */ `
    void main() {
      vec3 n = normalize( vNormal );
      vec3 v = normalize( cameraPosition - vWorld );
      vec3 r = reflect( -v, n );
      vec3 metal = vec3( 0.40, 0.395, 0.385 );
      vec3 colour = metal * ( seen( vWorld, r, 0.5, max( dot( n, v ), 0.0 ) ) * 0.8 + received( vWorld, n ) * 0.16 );
      gl_FragColor = vec4( colour * uDim + uGlow * 0.02, 1.0 );
      ${expose}
    }`,
    options,
    {},
  );
}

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
}

export type SheetUniforms = { [K in keyof SheetLook as `u${Capitalize<K>}`]: IUniform<SheetLook[K]> };
export type SheetMaterial = ShaderMaterial & { uniforms: SheetUniforms & { uShape: IUniform<Vector4>; uBelow: IUniform<Vector2> } };

/**
 * One poured layer: clear film, pigmented epoxy or a slice of polished concrete, by its values alone.
 * Only a sheet that may turn crystal clear needs blending. The others work out themselves what shows
 * through them, so they are drawn as solids and hide what lies behind before it costs anything.
 */
export function sheetMaterial(options: Options, surfaces: Surfaces, look: SheetLook, shape: Vector4, blend: boolean) {
  const uniforms: SheetUniforms = {
    uBody: { value: look.body.clone() },
    uDensity: { value: look.density },
    uRough: { value: look.rough },
    uPeel: { value: look.peel.clone() },
    uMineral: { value: look.mineral },
    uGround: { value: look.ground },
    uStrata: { value: look.strata },
    uEdge: { value: look.edge },
  };
  const made = material(
    /* glsl */ `
    uniform vec3 uBody;
    uniform float uDensity;
    uniform float uRough;
    uniform vec2 uPeel;
    uniform float uMineral;
    uniform float uGround;
    uniform float uStrata;
    uniform float uEdge;
    /** Corner cut, foot and height of this sheet. Then its top: -1 is open quartz, 1 takes the highlight. */
    uniform vec4 uShape;
    /** The slab under it: corner cut and height of its top. */
    uniform vec2 uBelow;
    uniform sampler2D uResin;
    uniform sampler2D uLayers;
    uniform sampler2D uSkin;
    uniform sampler2D uOpen;

    vec3 stoneAt( vec2 plan, float lod ) {
      vec3 stone = mix( textureLod( uSkin, plan, lod ).rgb, textureLod( uOpen, plan, lod ).rgb, uGround );
      return stone * ( 0.62 + 0.55 * stone.g );
    }

    /**
     * The cut edge of a clear sheet is a window through its whole length. Light entering here is
     * trapped between top and underside and leaves at the far side, so the ray is followed in plan
     * and its height folded back into the sheet.
     */
    vec3 carried( vec3 p, vec3 v, vec3 n ) {
      vec3 d = refract( -v, n, 0.6667 );
      vec2 at = p.xz / uLayer.w;
      float y = p.y - uLayer.y - uShape.y;
      float keep = 1.0 - fresnel( 0.04, max( dot( n, v ), 0.0 ) );
      for ( int i = 0; i < 3; i ++ ) {
        vec2 to = ( sign( d.xz ) * HALF - at ) / ( d.xz + sign( d.xz ) * 1e-4 + 1e-6 );
        float slant = d.x + d.z;
        float toCut = slant > 1e-4 ? ( HALF.x + HALF.y - uShape.x - at.x - at.y ) / slant : 1e4;
        float t = max( min( min( to.x, to.y ), toCut ), 0.0 );
        vec3 m = toCut < min( to.x, to.y ) ? vec3( 0.70711, 0.0, 0.70711 ) : to.x < to.y ? vec3( sign( d.x ), 0.0, 0.0 ) : vec3( 0.0, 0.0, sign( d.z ) );
        at += d.xz * t;
        y += d.y * t;
        keep *= exp( -0.35 * t );
        float c = dot( d, m );
        float bend = 1.0 - 2.25 * ( 1.0 - c * c );
        if ( bend > 0.0 ) {
          vec3 e = 1.5 * d + m * ( sqrt( bend ) - 1.5 * c );
          if ( mod( floor( y / uShape.z ), 2.0 ) > 0.5 ) e.y = -e.y;
          return seen( vec3( at.x, p.y, at.y ), e, 0.05, 1.0 ) * keep;
        }
        d -= 2.0 * c * m;
      }
      return vec3( 0.0 );
    }

    /** What shows through a smoked sheet: the slab below, softer the further away it is. */
    vec3 below( vec3 p, vec3 v, float haze ) {
      float t = max( p.y - uBelow.y, 0.0 ) / max( v.y, 0.12 );
      vec2 q = p.xz - v.xz * t;
      float spread = 0.0006 + t * haze;
      vec3 stone = stoneAt( ( q + HALF ) / ( 2.0 * HALF ), clamp( log2( spread * 1100.0 ), 0.0, 8.0 ) );
      float on = onSlab( q, uBelow.x, spread, spread );
      return mix( vec3( 0.0035, 0.0040, 0.0050 ) * uPower, stone * received( vec3( q.x, uBelow.y, q.y ), vec3( 0.0, 1.0, 0.0 ) ) * 0.62, on );
    }

    void main() {
      vec3 g = normalize( vNormal );
      vec3 v = normalize( cameraPosition - vWorld );
      vec2 at = vWorld.xz / uLayer.w;
      float y = vWorld.y - uLayer.y;
      float face = smoothstep( 0.55, 0.97, g.y );

      vec3 fine = texture2D( uResin, at * 5.3 ).rgb;
      vec3 broad = texture2D( uResin, at * 0.43 + 0.31 ).rgb;
      vec2 slope = ( ( fine.rg - 0.5 ) * uPeel.y + ( broad.rg - 0.5 ) * uPeel.x );
      vec3 n = normalize( g + vec3( slope.x, 0.0, slope.y ) * ( 0.35 + 0.65 * face ) );
      // Rounded edges thinner than a pixel would sparkle, so they count as rougher.
      vec3 bx = dFdx( g ), by = dFdy( g );
      float soft = min( ( dot( bx, bx ) + dot( by, by ) ) * 0.5, 0.2 );
      float rough = uRough * ( 0.82 + 0.36 * broad.b );

      // Colour of the body: resin with drifting pigment, or ground concrete.
      vec3 body = uBody * ( 0.72 + 0.56 * broad.b );
      vec2 flat_ = normalize( g.xz + 1e-5 );
      float run = dot( at, vec2( flat_.y, -flat_.x ) );
      vec2 plan = ( ( g.y > 0.6 ? at : vec2( run, y ) ) + HALF ) / ( 2.0 * HALF );
      vec3 stone = mix( texture2D( uSkin, plan ).rgb, texture2D( uOpen, plan ).rgb, uGround );
      stone *= 0.62 + 0.55 * stone.g;
      // Polishing closes the pores: stone turns deeper and richer.
      stone = mix( stone, stone * stone * 1.7 + stone * 0.22, 1.0 - smoothstep( 0.12, 0.5, uRough ) );
      body = mix( body, stone, uMineral );
      rough = mix( rough, uRough * ( 1.18 - 0.5 * stone.g ), uMineral );
      // Resin buried in quartz does not mirror the lights.
      rough = mix( rough, 0.6, uStrata * max( -uShape.w, 0.0 ) );

      // Cut edge of the coating: its build-up.
      vec3 layers = texture2D( uLayers, vec2( run, 1.0 - y / 0.15 ) ).rgb * 0.72;
      body = mix( body, layers, uStrata * ( 1.0 - face ) );
      // A saw leaves it satin.
      rough = mix( rough, 0.42, uStrata * ( 1.0 - smoothstep( 0.0, 0.35, g.y ) ) );

      rough = sqrt( rough * rough + soft );
      vec3 r = reflect( -v, n );
      float facing = max( dot( n, v ), 0.0 );
      float shine = fresnel( 0.043, facing ) * ( 1.0 - rough * 0.5 );
      // Shadows are lost on dark resin.
      vec3 light = uMineral > 0.01 ? received( vWorld, n ) : lit( vWorld, n );
      vec4 over = between( vWorld, r, rough );
      vec3 mirror = hall( vWorld, r, rough, facing );
      if ( g.y < 0.995 ) mirror += lamps( vWorld, r, rough );
      mirror = mirror * over.x + over.yzw;

      float solid = max( uMineral, smoothstep( 0.8, 1.0, uDensity ) );
      vec3 colour = body * light * solid;
      float density = 1.0;
      if ( solid < 0.999 ) {
        // Looking along a film means looking through more of it.
        float passes = pow( 1.0 - min( uDensity, 0.999 ), 1.0 / max( facing, 0.22 ) );
        float smoked = smoothstep( 0.12, 0.4, uDensity );
        vec3 resin = body * light * ( 1.0 - passes );
        if ( face > 0.0 ) {
          // The underside mirrors the lights once more.
          mirror *= 1.0 + ( 1.0 - smoked ) * 0.8 * passes * face;
          resin += below( vWorld, v, uRough * 0.30 ) * passes * smoked * face;
        }
        vec3 edge = vec3( 0.0 );
        if ( face < 1.0 ) {
          float tall = clamp( ( y - uShape.y ) / uShape.z, 0.0, 1.0 );
          float pipe = ( 0.35 + 0.65 * smoothstep( 0.45, 1.0, tall ) + 0.30 * smoothstep( 0.22, 0.0, tall ) ) * ( 0.8 + 0.4 * texture2D( uResin, vec2( run * 2.7, 0.2 ) ).b );
          edge = vec3( 0.30, 0.335, 0.38 ) * uEdge * pipe * light * mix( 0.06, 0.7, smoked );
          if ( smoked < 1.0 ) edge += carried( vWorld, v, n ) * ( 1.0 - smoked );
        }
        colour = mix( mix( edge, resin, face ), colour, solid );
        float veil = mix( 1.0 - passes * ( 1.0 - shine ) * ( 1.0 - shine ), 1.0, smoked );
        density = mix( mix( 1.0, veil, face ), 1.0, solid );
      }

      colour += mirror * shine;
      colour = colour * uDim + picked( at, uShape.x, uShape.y + uShape.z - y, 0.0016 ) * max( uShape.w, 0.0 );
      gl_FragColor = vec4( colour, density );
      ${expose}
    }`,
    options,
    {
      ...uniforms,
      uShape: { value: shape },
      uBelow: { value: new Vector2( 0.5, 0.44 ) },
      uResin: { value: surfaces.resin },
      uLayers: { value: surfaces.strata },
      uSkin: { value: surfaces.top },
      uOpen: { value: surfaces.polished },
    },
    { blend },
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
      vec3 n = normalize( cross( dFdx( vWorld ), dFdy( vWorld ) ) );
      n = normalize( mix( n, normalize( vNormal ), 0.35 ) );
      vec3 v = normalize( cameraPosition - vWorld );
      float tone = vSeed < 0.46 ? 0.035 : vSeed < 0.72 ? 0.08 : vSeed < 0.91 ? 0.17 : 0.40;
      vec3 body = tone * ( 0.7 + 0.6 * fract( vSeed * 57.0 ) ) * mix( vec3( 0.94, 0.98, 1.06 ), vec3( 1.04, 1.0, 0.94 ), fract( vSeed * 91.0 ) );
      vec3 r = reflect( -v, n );
      float deep = smoothstep( uLayer.y + uFoot - 0.003, uLayer.y + uFoot + 0.013, vWorld.y );
      float facing = max( dot( n, v ), 0.0 );
      vec3 colour = body * received( vWorld, n ) * mix( 0.22, 1.0, deep );
      colour += seen( vWorld, r, 0.3, facing ) * fresnel( 0.05, facing ) * deep * between( vWorld, r, 0.3 ).x;
      gl_FragColor = vec4( colour * uDim, 1.0 );
      ${expose}
    }`,
    options,
    { uFoot: { value: foot } },
  );
}

/** Dark polished floor under the model. It mirrors the hall lights and everything that stands or floats above it. */
export function groundMaterial(options: Options, surfaces: Surfaces, atlas: { rows: Vector4; scale: number }) {
  return material(
    /* glsl */ `
    uniform sampler2D uSides;
    uniform vec4 uRows;
    uniform float uScale;
    uniform sampler2D uResin;
    void main() {
      vec3 p = vWorld;
      vec3 v = normalize( cameraPosition - p );
      float away = length( p.xz );
      vec3 drift = texture2D( uResin, p.xz * 0.21 ).rgb;
      vec3 n = normalize( vec3( ( drift.r - 0.5 ) * 0.006, 1.0, ( drift.g - 0.5 ) * 0.006 ) );
      vec3 r = reflect( -v, n );
      r.y = abs( r.y );
      float rough = 0.19 + 0.07 * drift.b;
      float facing = max( dot( n, v ), 0.0 );
      // Seen flat, a rough floor mirrors less than a smooth one.
      float shine = fresnel( 0.04, facing ) * ( 0.62 + 0.38 * smoothstep( 0.1, 0.5, facing ) );

      vec3 o = toRig( p );
      vec3 up_ = vec3( 0.0, 1.0, 0.0 );
      vec3 pool = WHITE * 62.0 * lamp( KEY_AT - o, up_, KEY_TO ) + COOL * 23.0 * lamp( RIM_AT - o, up_, RIM_TO );
      vec3 colour = vec3( 0.0050, 0.0062, 0.0088 ) * ( 0.8 + 0.4 * drift.b ) * pool * uPower;
      vec4 over = between( p, r, rough );
      vec3 mirror = hall( p, r, rough, facing ) * vec3( 0.80, 0.90, 1.06 ) * over.x + over.yzw;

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
      enter = max( enter, uLayer.y / rise );
      float blur = 0.012 + max( enter, 0.0 ) * 0.10;
      float hit = enter > -0.02 ? smoothstep( -blur * 0.4, blur, leave - enter ) : 0.0;
      if ( hit > 0.0 ) {
        vec3 q = p + r * max( enter, 0.0 );
        // Corners soften with distance too, so each face fades into the next.
        float broken = smoothstep( -blur * 1.6, blur * 1.6, gap );
        vec3 out_ = turn > 0.0 ? vec3( -sign( r.x ), 0.0, 0.0 ) : vec3( 0.0, 0.0, -sign( r.z ) );
        float side = out_.z > 0.5 ? q.x + HALF.x : out_.z < -0.5 ? HALF.x - q.x : out_.x > 0.5 ? 0.51 - q.z : q.z + HALF.y;
        float row = out_.z > 0.5 ? uRows.y : out_.z < -0.5 ? uRows.x : out_.x > 0.5 ? uRows.w : uRows.z;
        float up = q.y - uLayer.y;
        vec2 uv = vec2( side * uScale + 0.006, row + ( uLayer.z - up ) * uScale );
        float lod = clamp( log2( 1.0 + max( enter, 0.0 ) * 90.0 ) + 1.2, 0.0, 7.0 );
        vec3 stone = textureLod( uSides, uv, lod ).rgb;
        stone = mix( stone * ( 0.62 + 0.55 * stone.g ), vec3( 0.07 ), broken );
        vec3 lean = normalize( mix( mix( vec3( 0.0, 0.0, -sign( r.z ) ), vec3( -sign( r.x ), 0.0, 0.0 ), smoothstep( -blur, blur, turn ) ), vec3( 0.70711, 0.0, 0.70711 ), broken ) );
        vec3 slab = stone * received( vec3( q.x, max( q.y, 0.0 ), q.z ), lean ) * ( 0.55 + 0.45 * smoothstep( -0.02, 0.26, up ) );
        mirror = mix( mirror, slab * 0.8, hit );
      }
      colour += mirror * shine;
      // The hall falls away into the dark.
      colour *= exp( -max( away - 1.9, 0.0 ) * 0.27 );
      gl_FragColor = vec4( colour * uDim, 1.0 );
      ${expose}
    }`,
    options,
    {
      uSides: { value: surfaces.sides },
      uRows: { value: atlas.rows },
      uScale: { value: atlas.scale },
      uResin: { value: surfaces.resin },
    },
  );
}
