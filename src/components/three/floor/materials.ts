import { BackSide, Color, FrontSide, ShaderMaterial, Vector2, Vector4, type IUniform, type Side, type Texture } from "three";
import "../tone";
import { finish, studio } from "./studio";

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

interface Options {
  above: Vector4[];
  shared: Shared;
  focus: Focus;
}

function material(
  fragmentShader: string,
  { above, shared, focus: own }: Options,
  uniforms: Record<string, IUniform>,
  more: { defines?: Record<string, unknown>; blend?: boolean; side?: Side } = {},
) {
  return new ShaderMaterial({
    defines: { ABOVE: above.length, ...more.defines },
    uniforms: { ...shared, ...own, ...(above.length ? { uAbove: { value: above } } : {}), ...uniforms },
    vertexShader: vertex,
    fragmentShader: varyings + studio + focus + fragmentShader,
    side: more.side ?? FrontSide,
    // Light is added at full strength while the body lets the layer behind shine through.
    ...(more.blend ? { transparent: true, premultipliedAlpha: true } : {}),
  });
}

/** Sawn, broken and ground concrete. Both share one shader and differ in their picture. */
export function concreteMaterial(options: Options, colour: Texture, detail: Texture, side: boolean) {
  return material(
    /* glsl */ `
    uniform sampler2D uColour;
    uniform sampler2D uDetail;
    uniform float uPolish;
    varying vec2 vUv;
    void main() {
      vec3 base = texture2D( uColour, vUv ).rgb;
      base *= 0.62 + 0.55 * dot( base, vec3( 0.333 ) );
      vec3 detail = texture2D( uDetail, vUv ).rgb;
      vec2 slope = detail.rg * 2.0 - 1.0;
      vec3 g = normalize( vNormal );
      vec3 v = normalize( cameraPosition - vWorld );
      #ifdef SIDE
        vec3 along = normalize( vec3( g.z, 1e-4, -g.x ) );
        vec3 n = normalize( along * slope.x + vec3( 0.0, slope.y, 0.0 ) + g * sqrt( max( 1.0 - dot( slope, slope ), 0.02 ) ) );
      #else
        slope *= 1.0 - uPolish * 0.85;
        vec3 n = normalize( vec3( slope.x, 1.0, -slope.y ) );
      #endif
      float rough = clamp( detail.b, 0.2, 1.0 );
      #ifndef SIDE
        rough = mix( rough, 0.07 + 0.10 * rough, uPolish );
        base = mix( base, base * base * 1.5 + base * 0.25, uPolish );
      #endif
      vec3 r = reflect( -v, n );
      float shine = fresnel( 0.045, max( dot( n, v ), 0.0 ) ) * ( 1.0 - rough * 0.55 );
      vec3 colour = base * received( vWorld, n ) + seen( vWorld, r, rough ) * shine * clear( vWorld, r, rough );
      // The slab stands on a dark floor, so its foot loses light.
      #ifdef SIDE
        colour *= 0.42 + 0.58 * smoothstep( -0.02, 0.30, vWorld.y - uLayer.y );
      #endif
      vec2 at = vWorld.xz / uLayer.w;
      float corner = smoothstep( 0.02, 0.10, ( HALF.x + HALF.y - uLayer.x - at.x - at.y ) * 0.70711 );
      colour = colour * uDim + picked( at, uLayer.x, uLayer.y + uLayer.z - vWorld.y, 0.0016 ) * corner;
      gl_FragColor = vec4( colour, 1.0 );
      ${finish}
    }`,
    options,
    { uColour: { value: colour }, uDetail: { value: detail }, uPolish: { value: 0 } },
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
      vec3 colour = metal * ( seen( vWorld, r, 0.6 ) * 0.7 + received( vWorld, n ) * 0.22 );
      gl_FragColor = vec4( colour * uDim + uGlow * 0.02, 1.0 );
      ${finish}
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
export type SheetMaterial = ShaderMaterial & { uniforms: SheetUniforms & { uShape: IUniform<Vector4> } };

/** One poured layer: clear film, pigmented epoxy or a slice of polished concrete, by its values alone. */
export function sheetMaterial(options: Options, surfaces: Surfaces, look: SheetLook, shape: Vector4) {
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
    uniform sampler2D uResin;
    uniform sampler2D uLayers;
    uniform sampler2D uSkin;
    uniform sampler2D uOpen;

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

      // Cut edge: the build-up of the coating, or light carried inside clear resin.
      vec3 layers = texture2D( uLayers, vec2( run, 1.0 - y / 0.15 ) ).rgb;
      body = mix( body, layers, uStrata * ( 1.0 - face ) );
      float tall = clamp( ( y - uShape.y ) / uShape.z, 0.0, 1.0 );
      float pipe = ( 0.35 + 0.65 * smoothstep( 0.45, 1.0, tall ) + 0.30 * smoothstep( 0.22, 0.0, tall ) ) * ( 0.8 + 0.4 * texture2D( uResin, vec2( run * 2.7, 0.2 ) ).b );
      float cut = ( 1.0 - face ) * ( 1.0 - uStrata ) * ( 1.0 - uMineral ) * ( 1.0 - smoothstep( 0.85, 1.0, uDensity ) );

      rough = sqrt( rough * rough + soft );
      vec3 r = reflect( -v, n );
      float facing = max( dot( n, v ), 0.0 );
      float shine = fresnel( 0.043, facing ) * ( 1.0 - rough * 0.5 );
      vec3 light = received( vWorld, n );
      vec3 gloss = seen( vWorld, r, rough ) * shine * clear( vWorld, r, rough );

      // Looking along a film means looking through more of it.
      float density = 1.0 - pow( 1.0 - min( uDensity, 0.999 ), 1.0 / max( facing, 0.22 ) );
      density = mix( density, max( density, 0.55 ), cut );
      density = max( density, uMineral );
      vec3 inner = mix( body, vec3( 0.36, 0.40, 0.45 ) * uEdge * pipe, cut );

      vec3 colour = inner * light * density + gloss;
      colour = colour * uDim + picked( at, uShape.x, uShape.y + uShape.z - y, 0.0016 ) * max( uShape.w, 0.0 );
      gl_FragColor = vec4( colour, density );
      ${finish}
    }`,
    options,
    {
      ...uniforms,
      uShape: { value: shape },
      uResin: { value: surfaces.resin },
      uLayers: { value: surfaces.strata },
      uSkin: { value: surfaces.top },
      uOpen: { value: surfaces.polished },
    },
    { blend: true },
  );
  return made as SheetMaterial;
}

/** The far edges of a clear sheet, seen through it. Shares the sheet's values. */
export function rearEdgeMaterial(options: Options, sheet: SheetMaterial) {
  const { uEdge, uDensity, uMineral, uShape } = sheet.uniforms;
  return material(
    /* glsl */ `
    uniform float uEdge;
    uniform float uDensity;
    uniform float uMineral;
    uniform vec4 uShape;
    void main() {
      vec3 g = normalize( vNormal );
      float tall = clamp( ( vWorld.y - uLayer.y - uShape.y ) / uShape.z, 0.0, 1.0 );
      float upright = 1.0 - smoothstep( 0.2, 0.8, abs( g.y ) );
      float shown = upright * ( 1.0 - uMineral ) * ( 1.0 - smoothstep( 0.5, 0.95, uDensity ) );
      vec3 colour = vec3( 0.36, 0.40, 0.45 ) * uEdge * ( 0.25 + 0.75 * tall * tall ) * received( vWorld, -g ) * shown * 0.5;
      gl_FragColor = vec4( colour * uDim, shown * 0.3 );
      ${finish}
    }`,
    options,
    { uEdge, uDensity, uMineral, uShape },
    { blend: true, side: BackSide },
  );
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
      vec3 colour = body * received( vWorld, n ) * mix( 0.22, 1.0, deep );
      colour += seen( vWorld, r, 0.34 ) * fresnel( 0.05, max( dot( n, v ), 0.0 ) ) * deep * clear( vWorld, r, 0.34 );
      gl_FragColor = vec4( colour * uDim, 1.0 );
      ${finish}
    }`,
    options,
    { uFoot: { value: foot } },
  );
}

/** Dark polished floor under the model, with the slab mirrored in it. It fades into the panel. */
export function groundMaterial(options: Options, surfaces: Surfaces, panel: Color, atlas: { rows: Vector4; scale: number }) {
  return material(
    /* glsl */ `
    uniform vec3 uPanel;
    uniform sampler2D uSides;
    uniform vec4 uRows;
    uniform float uScale;
    uniform sampler2D uResin;
    void main() {
      vec3 p = vWorld;
      vec3 v = normalize( cameraPosition - p );
      float away = length( p.xz );
      float mask = 1.0 - smoothstep( 0.9, 2.9, away );
      vec3 drift = texture2D( uResin, p.xz * 0.21 ).rgb;
      vec3 n = normalize( vec3( ( drift.r - 0.5 ) * 0.022, 1.0, ( drift.g - 0.5 ) * 0.022 ) );
      vec3 r = reflect( -v, n );
      float rough = 0.33 + 0.10 * drift.b;
      float shine = fresnel( 0.05, max( dot( n, v ), 0.0 ) );

      vec3 colour = vec3( 0.0056, 0.0066, 0.0086 ) * ( 0.8 + 0.4 * drift.b ) * received( p, vec3( 0.0, 1.0, 0.0 ) );
      vec3 mirror = seen( p, r, rough ) * 0.16;

      // Where does the reflected ray meet the slab?
      vec3 o = vec3( p.xz, ( HALF.x + HALF.y - uLayer.x - p.x - p.z ) * 0.70711 );
      vec3 dir = vec3( r.xz, ( r.x + r.z ) * 0.70711 );
      vec2 ta = ( -HALF - o.xy ) / dir.xy, tb = ( HALF - o.xy ) / dir.xy;
      vec2 lo = min( ta, tb ), hi = max( ta, tb );
      float td = o.z / dir.z;
      float enter = max( lo.x, lo.y ), leave = min( hi.x, hi.y );
      float gap = dir.z < 0.0 ? td - enter : -1.0;
      float turn = lo.x - lo.y;
      if ( dir.z < 0.0 ) enter = max( enter, td ); else leave = min( leave, td );
      float rise = max( r.y, 0.02 );
      leave = min( leave, ( uLayer.y + uLayer.z ) / rise );
      enter = max( enter, uLayer.y / rise );
      float blur = 0.012 + max( enter, 0.0 ) * 0.16;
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
        stone = mix( stone * ( 0.62 + 0.55 * stone.g ), vec3( 0.12 ), broken );
        vec3 lean = normalize( mix( mix( vec3( 0.0, 0.0, -sign( r.z ) ), vec3( -sign( r.x ), 0.0, 0.0 ), smoothstep( -blur, blur, turn ) ), vec3( 0.70711, 0.0, 0.70711 ), broken ) );
        vec3 slab = stone * received( vec3( q.x, max( q.y, 0.0 ), q.z ), lean ) * ( 0.42 + 0.58 * smoothstep( -0.02, 0.30, up ) );
        mirror = mix( mirror, slab * 2.2, hit * exp( -q.y * 2.6 ) );
      }
      colour += mirror * shine * 1.35;
      gl_FragColor = vec4( colour * uDim, 1.0 );
      ${finish}
      gl_FragColor.rgb = mix( uPanel, gl_FragColor.rgb, mask * mask * ( 3.0 - 2.0 * mask ) );
    }`,
    options,
    {
      // Compared after tone mapping, so the edge matches the page to the last digit.
      uPanel: { value: panel.clone().convertLinearToSRGB() },
      uSides: { value: surfaces.sides },
      uRows: { value: atlas.rows },
      uScale: { value: atlas.scale },
      uResin: { value: surfaces.resin },
    },
  );
}
