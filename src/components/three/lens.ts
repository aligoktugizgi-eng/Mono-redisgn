import {
  BufferGeometry,
  Camera,
  CustomBlending,
  DepthTexture,
  Float32BufferAttribute,
  HalfFloatType,
  LinearFilter,
  MathUtils,
  Matrix4,
  Mesh,
  NoBlending,
  NormalBlending,
  OneFactor,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Color,
  type IUniform,
  type PerspectiveCamera,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from "three";
import { inTurn } from "./settle";
import "./tone";

export interface LensOptions {
  /** Colour of the page around the picture. The corners fall off into it. */
  page: Color;
  /** Samples per blurred pixel. More is smoother, fewer is faster. */
  taps: number;
  /** Halvings of the picture for the glow, three or more. Each one doubles its reach. */
  reach: number;
  /** Where the fall-off into the page starts and ends, counted in squares from the middle. */
  fall?: readonly [number, number];
  /** Whether what the camera sweeps past smears. Not where it jumps from place to place and the picture then stands still. */
  smears?: boolean;
  /** Whether the picture goes on developing while nothing moves, see `refine`. */
  rests?: boolean;
}

export interface Optics {
  /** Distance to what is sharp, in metres. */
  distance: number;
  /** Blur far behind it, as a share of the square. 0 keeps everything sharp. */
  aperture: number;
}

const triangle = new BufferGeometry().setAttribute(
  "position",
  new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
);
const still = new Camera();
const quad = new Mesh<BufferGeometry, ShaderMaterial>(triangle);
quad.frustumCulled = false;

/**
 * How long the shutter stays open, in seconds. Whatever the camera sweeps past in that time smears along its path,
 * which is what makes a fast move look filmed instead of flickering from place to place.
 */
const SHUTTER = 1 / 75;
/** A move faster than this between two frames is a cut, in shares of the picture. Cuts stay sharp. */
const CUT = 0.3;

/**
 * Where each point of the picture was one frame ago, told by its depth alone: all that moves it is the camera.
 * Gives the way it travels while the shutter is open, in pixels of the target.
 */
const travel = /* glsl */ `
  uniform mat4 uBefore;
  uniform float uOpen;
  vec2 travel( float depth, vec2 texel ) {
    if ( uOpen <= 0.0 ) return vec2( 0.0 );
    vec3 now = vec3( vUv, depth ) * 2.0 - 1.0;
    vec4 was = uBefore * vec4( now, 1.0 );
    vec2 way = ( now.xy - was.xy / max( was.w, 0.1 ) ) * 0.5 * uOpen / texel;
    return way * min( 1.0, 16.0 / max( length( way ), 0.001 ) );
  }
`;

/** How far a depth is out of focus: radius of its disc in pixels of the half-size picture, below 0 in front of the focus. */
const defocus = /* glsl */ `
  #include <packing>
  uniform sampler2D uDepth;
  /** Near and far plane, focus distance, blur in pixels far behind the focus. */
  uniform vec4 uOptics;
  float defocus( float depth ) {
    float z = - perspectiveDepthToViewZ( depth, uOptics.x, uOptics.y );
    return clamp( uOptics.w * ( z - uOptics.z ) / z, -16.0, 16.0 );
  }
`;

/** Many exposures show more of a texture than one does, so scenes read theirs one level finer meanwhile. */
export const FINER = -1;
/** Exposures that make up a picture at rest, a power of two. */
const EXPOSURES = 64;
/** The finer picture starts to show after so many of them, and has taken over after so many. */
const showing = { from: 8, to: 40 };
/** Seconds in which it hands back to the live picture once something moves. */
const RETURN = 0.2;

/** Spots spread evenly over a disc, in an order that spreads the first few of them evenly as well. */
function spot(i: number) {
  let at = 0;
  for (let bit = EXPOSURES >> 1, rest = i; bit > 0; bit >>= 1, rest >>= 1) if (rest & 1) at |= bit;
  const radius = Math.sqrt((at + 0.5) / EXPOSURES);
  return [radius * Math.cos(at * 2.39996323), radius * Math.sin(at * 2.39996323)] as const;
}

const now = new Matrix4();
const whole = new Matrix4();
const probe = new Vector3();
const places = [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]] as const;

/** Fills a target, or the canvas, with a pass. */
export function paint(gl: WebGLRenderer, material: ShaderMaterial, to: WebGLRenderTarget | null) {
  quad.material = material;
  gl.setRenderTarget(to);
  gl.render(quad, still);
}

/** Builds the shader of a pass ahead of its first use, for the kind of target it draws into. */
export function compilePass(gl: WebGLRenderer, material: ShaderMaterial, to: WebGLRenderTarget | null) {
  quad.material = material;
  gl.setRenderTarget(to);
  return gl.compileAsync(quad, still);
}

/**
 * Last lines of every shader in front of the lens. Edges are smoothed by averaging samples, and one
 * sample on a lamp would drown all others and leave dotted outlines. Squeezed below 1, samples weigh
 * about as much as the eye gives them. The lens then stretches the light back to full strength.
 * Squeezed light cannot simply be added up, so a bright film also holds back what lies behind it.
 * Where the sums of a phone end in no number at all, the pixel goes dark here. Left alone, it would spread through the
 * glow as a black square. Told by its bits, because chips differ in how they compare such values.
 */
export const expose = /* glsl */ `
  if ( any( equal( floatBitsToUint( gl_FragColor ) & 0x7f800000u, uvec4( 0x7f800000u ) ) ) ) gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
  float peak_ = 1.0 + max( gl_FragColor.r, max( gl_FragColor.g, gl_FragColor.b ) );
  gl_FragColor = vec4( gl_FragColor.rgb / peak_, 1.0 - ( 1.0 - gl_FragColor.a ) / peak_ );
`;
/** The way back from there to linear light. */
export const stretch = /* glsl */ `
  vec3 stretch( vec3 c ) { return c / max( 1.0 - max( c.r, max( c.g, c.b ) ), 0.01 ); }
`;

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4( position.xy, 0.0, 1.0 );
  }
`;

/** A shader that fills a picture. `vUv` runs from 0 to 1 across it. */
export const pass = (fragmentShader: string, uniforms: Record<string, IUniform>, defines = {}) =>
  new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader,
    uniforms,
    defines,
    depthTest: false,
    depthWrite: false,
    blending: NoBlending,
  });

/** The sharp and the blurred picture together, before the glow and the film. */
const together = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uShot;
  uniform sampler2D uSoft;
  uniform vec2 uTexel;
  uniform vec2 uPixel;
  /** The finer picture from before something moved, and how much of it still shows. */
  uniform sampler2D uSum;
  uniform float uLast;
  ${stretch}
  ${travel}
  ${defocus}
  float discAt( float x, float y ) { return defocus( texture2D( uDepth, vUv + vec2( x, y ) * uPixel ).r ); }
  vec3 together() {
    vec3 colour = stretch( texture2D( uShot, vUv ).rgb );
    if ( uOptics.w > 0.3 ) {
      float depth = texture2D( uDepth, vUv ).r;
      float disc = defocus( depth );
      float smear = 0.45 * length( travel( depth, uTexel ) );
      float own = max( abs( disc ), smear );
      // The blurred picture has half the size. Each pixel takes from it what is as blurred as itself, so outlines stay whole.
      // Whole pixels only, as in the pass before: between two of them lies light from both sides of an outline.
      vec4 soft = vec4( 0.0 );
      float weight = 0.0;
      vec2 at = vUv / uTexel;
      ivec2 middle = ivec2( at );
      vec2 off = at - vec2( middle ) - 0.5;
      for ( int i = 0; i < 9; i ++ ) {
        ivec2 step_ = ivec2( i % 3, i / 3 ) - 1;
        vec4 s = texelFetch( uSoft, clamp( middle + step_, ivec2( 0 ), textureSize( uSoft, 0 ) - 1 ), 0 );
        // Nearly the same for all nine, which evens out the pattern of the spiral.
        vec2 share = mix( vec2( 0.6 ), 0.7 + off * vec2( step_ ), vec2( step_ * step_ ) );
        // Strictly so along sharp outlines. Both sides of a blurred one run into each other.
        float strict = mix( 12.0, 0.05, smoothstep( 0.4, 1.2, min( s.a, own ) ) );
        float w = share.x * share.y * ( exp2( -strict * abs( s.a - own ) ) + 1e-5 );
        soft += s * w;
        weight += w;
      }
      float open = smoothstep( 0.35, 1.3, soft.a / weight );
      // Right next to the outline of something sharp, or nearly so, the sharp picture already holds a fine mix of both sides.
      if ( open > 0.0 && disc > 0.35 ) {
        float next = min( min( discAt( 1.0, 0.0 ), discAt( -1.0, 0.0 ) ), min( discAt( 0.0, 1.0 ), discAt( 0.0, -1.0 ) ) );
        if ( next < disc - 0.25 ) open *= smoothstep( 0.3, 1.2, max( abs( next ), 2.0 * smear ) );
      }
      colour = mix( colour, soft.rgb / weight, open );
    }
    if ( uLast > 0.0 ) {
      vec4 sum = texture2D( uSum, vUv );
      colour = mix( colour, sum.rgb / sum.a, uLast );
    }
    return colour;
  }
`;

/** Glow, the response of the film, the fall-off into the page, and grain. */
const graded = /* glsl */ `
  uniform sampler2D uGlow;
  uniform vec3 uPage;
  /** Size of the picture for the falloff, counted in squares. */
  uniform vec2 uShape;
  uniform vec2 uFall;
  uniform float uTime;
  uniform float uGlare;
  uniform float uGrain;
  float hash( vec2 p ) {
    vec3 q = fract( vec3( p.xyx ) * 0.1031 );
    q += dot( q, q.yzx + 33.33 );
    return fract( ( q.x + q.y ) * q.z );
  }
  void main() {
    vec3 colour = mix( together(), texture2D( uGlow, vUv ).rgb, uGlare );
    gl_FragColor = vec4( colour, 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>

    float out_ = length( ( vUv - 0.5 ) * uShape );
    float fall = smoothstep( uFall.x, uFall.y, out_ );
    vec3 film = gl_FragColor.rgb;
    // Grain sits in the middle tones, as on film. Black stays black, so the page can meet the picture.
    float tone = dot( film, vec3( 0.2126, 0.7152, 0.0722 ) );
    float seed = floor( uTime * 24.0 );
    vec2 cell = gl_FragCoord.xy;
    float noise = hash( cell + seed * 17.13 ) + hash( cell + seed * 31.71 + 57.0 ) - 1.0;
    film += noise * uGrain * sqrt( tone ) * ( 1.0 - tone );
    // Nothing gets darker than the page, or the picture would lie on it as a black rectangle.
    film = mix( uPage + film * ( 1.0 - uPage ), uPage, fall );
    // Fine noise below one tone step keeps long dark gradients free of bands.
    film += ( hash( cell + 0.37 ) - 0.5 ) / 255.0;
    gl_FragColor = vec4( film, 1.0 );
  }
`;

const buffer = () => new WebGLRenderTarget(4, 4, { type: HalfFloatType, magFilter: LinearFilter, minFilter: LinearFilter, depthBuffer: false });

/**
 * What a camera does to light on its way to the picture. The scene is drawn in linear light, so
 * a lamp stays many times brighter than white: it glows, blurs into discs and rolls off like film.
 * All in one chain of small passes, most of them on a quarter of the pixels or fewer.
 */
export class Lens {
  /** The scene before the lens: linear light, squeezed by `expose`. */
  readonly shot: WebGLRenderTarget;
  private readonly half = buffer();
  private readonly coarse = buffer();
  private readonly soft = buffer();
  private readonly glow: WebGLRenderTarget[];
  /** Side of the square in the middle that every shape of picture shows in full. Blur and corners are measured against it. */
  private square = 4;

  private readonly shutter = { uBefore: { value: new Matrix4() }, uOpen: { value: 0 } };
  private readonly focus = { uDepth: { value: null as DepthTexture | null }, uOptics: { value: new Vector4() } };
  private readonly smears: boolean;
  private readonly rests: boolean;
  /** The camera of the last frame, and when that was. */
  private readonly before = new Matrix4();
  private seen = 0;

  private readonly prepare = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uShot;
    uniform vec2 uTexel;
    ${stretch}
    ${travel}
    ${defocus}
    float depthAt( float x, float y ) { return texture2D( uDepth, vUv + uTexel * vec2( x, y ) ).r; }
    float discAt( float x, float y ) { return defocus( depthAt( x, y ) ); }
    void main() {
      vec4 depths = vec4( depthAt( -0.5, -0.5 ), depthAt( 0.5, -0.5 ), depthAt( -0.5, 0.5 ), depthAt( 0.5, 0.5 ) );
      vec2 way = travel( depths.x, uTexel );
      bool moving = dot( way, way ) > 1.0;
      int count = moving ? 12 : 4;
      vec4 discs = vec4( defocus( depths.x ), defocus( depths.y ), defocus( depths.z ), defocus( depths.w ) );
      // A pixel on an outline holds light from both sides, but only one depth. It goes with the nearer side,
      // or the light on a sharp rim would blur along with what lies far behind it.
      vec4 beside = min(
        vec4( discAt( -1.5, -0.5 ), discAt( 1.5, -0.5 ), discAt( -1.5, 0.5 ), discAt( 1.5, 0.5 ) ),
        vec4( discAt( -0.5, -1.5 ), discAt( 0.5, -1.5 ), discAt( -0.5, 1.5 ), discAt( 0.5, 1.5 ) )
      );
      beside = min( beside, min( discs.yxwz, discs.zwxy ) );
      discs = mix( discs, beside, step( beside + 0.25, discs ) );
      // Four pixels become one, and one disc. What has another disc stays out of it, or its light would spread as wide as what lies behind.
      vec2 rows = vec2( abs( discs.x ) > abs( discs.y ) ? discs.x : discs.y, abs( discs.z ) > abs( discs.w ) ? discs.z : discs.w );
      float disc = abs( rows.x ) > abs( rows.y ) ? rows.x : rows.y;
      vec4 same = 1.0 - smoothstep( 0.1, 0.25, abs( discs - disc ) );
      float dither = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
      // Lamps are held back a little, so single bright pixels cannot flicker.
      vec4 sum = vec4( 0.0 );
      for ( int i = 0; i < count; i ++ ) {
        vec2 at = vUv + uTexel * ( moving ? way * ( ( float( i ) + dither ) / 12.0 - 0.5 ) : vec2( i & 1, i >> 1 ) - 0.5 );
        vec3 c = stretch( texture2D( uShot, at ).rgb );
        sum += vec4( c, 1.0 ) * ( moving ? 1.0 : same[ i ] ) / ( 1.0 + max( c.r, max( c.g, c.b ) ) * 0.12 );
      }
      gl_FragColor = vec4( sum.rgb / sum.a, disc );
    }`,
    { uShot: { value: null }, uTexel: { value: new Vector2() }, ...this.shutter, ...this.focus },
  );

  /** Half the resolution once more, for wide discs. Again each pixel stands for one disc, the widest it holds. */
  private readonly gather = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uHalf;
    void main() {
      ivec2 from = ivec2( gl_FragCoord.xy ) * 2;
      vec4 four[ 4 ];
      vec4 widest = vec4( 0.0 );
      for ( int i = 0; i < 4; i ++ ) {
        four[ i ] = texelFetch( uHalf, min( from + ivec2( i & 1, i >> 1 ), textureSize( uHalf, 0 ) - 1 ), 0 );
        if ( abs( four[ i ].a ) >= abs( widest.a ) ) widest = four[ i ];
      }
      vec4 sum = vec4( 0.0 );
      float weight = 0.0;
      for ( int i = 0; i < 4; i ++ ) {
        float same = 1.0 - smoothstep( 0.25, 1.0, abs( four[ i ].a - widest.a ) );
        sum += four[ i ] * same;
        weight += same;
      }
      gl_FragColor = sum / weight;
    }`,
    { uHalf: { value: null } },
  );

  private readonly blur: ShaderMaterial;

  private readonly shrink = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uFrom;
    uniform vec2 uTexel;
    /** Alpha carries the widest blur nearby of anything in front of the focus, for the disc pass to know how far to look. */
    float ahead = 0.0;
    vec3 s( float x, float y ) {
      vec4 c = texture2D( uFrom, vUv + vec2( x, y ) * uTexel );
      ahead = min( ahead, c.a );
      return c.rgb;
    }
    void main() {
      vec3 c = s( 0.0, 0.0 ) * 0.125;
      c += ( s( -2.0, -2.0 ) + s( 2.0, -2.0 ) + s( -2.0, 2.0 ) + s( 2.0, 2.0 ) ) * 0.03125;
      c += ( s( 0.0, -2.0 ) + s( -2.0, 0.0 ) + s( 2.0, 0.0 ) + s( 0.0, 2.0 ) ) * 0.0625;
      c += ( s( -1.0, -1.0 ) + s( 1.0, -1.0 ) + s( -1.0, 1.0 ) + s( 1.0, 1.0 ) ) * 0.125;
      gl_FragColor = vec4( c, ahead );
    }`,
    { uFrom: { value: null }, uTexel: { value: new Vector2() } },
  );

  private readonly grow = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uFrom;
    uniform vec2 uTexel;
    uniform float uShare;
    vec3 s( float x, float y ) { return texture2D( uFrom, vUv + vec2( x, y ) * uTexel ).rgb; }
    void main() {
      vec3 c = s( 0.0, 0.0 ) * 4.0;
      c += ( s( -1.0, 0.0 ) + s( 1.0, 0.0 ) + s( 0.0, -1.0 ) + s( 0.0, 1.0 ) ) * 2.0;
      c += s( -1.0, -1.0 ) + s( 1.0, -1.0 ) + s( -1.0, 1.0 ) + s( 1.0, 1.0 );
      gl_FragColor = vec4( c / 16.0, uShare );
    }`,
    { uFrom: { value: null }, uTexel: { value: new Vector2() }, uShare: { value: 0.6 } },
  );

  private readonly own = {
    uShot: { value: null as Texture | null },
    uSoft: { value: null as Texture | null },
    uTexel: { value: new Vector2() },
    uPixel: { value: new Vector2() },
    uSum: { value: null as Texture | null },
    uLast: { value: 0 },
    ...this.shutter,
    ...this.focus,
  };
  private readonly film = {
    uGlow: { value: null as Texture | null },
    uPage: { value: new Vector3() },
    uShape: { value: new Vector2(1, 1) },
    uFall: { value: new Vector2() },
    uTime: { value: 0 },
    uGlare: { value: 0.07 },
    uGrain: { value: 0.035 },
  };

  private readonly develop = pass(`${together}\n${graded}`, { ...this.own, ...this.film });

  /** The live picture as it was when everything came to rest, for the finer one to grow out of. */
  private readonly kept = buffer();
  /** The light of all exposures so far, and in alpha how much each pixel has had. */
  private readonly sum = buffer();
  private taken = 0;
  /** How much of the finer picture shows. */
  private shown = 0;

  private readonly keep = pass(`${together}\nvoid main() { gl_FragColor = vec4( together(), 1.0 ); }`, this.own);

  private readonly add = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uShot;
    uniform vec2 uPixel;
    uniform float uTurn;
    ${stretch}
    ${defocus}
    vec3 light( vec2 at ) { return stretch( texture2D( uShot, at ).rgb ); }
    void main() {
      vec3 colour = light( vUv );
      float disc = abs( defocus( texture2D( uDepth, vUv ).r ) );
      // Of what is far out of focus, the exposures lie well apart. Each is blurred just enough to reach the next one.
      float gap = disc * ${(5 / Math.sqrt(EXPOSURES)).toFixed(4)};
      if ( gap > 0.4 ) {
        float weight = 1.0;
        for ( int i = 0; i < 9; i ++ ) {
          float turn = uTurn + float( i ) * 2.39996323;
          vec2 at = vUv + vec2( cos( turn ), sin( turn ) ) * sqrt( ( float( i ) + 0.5 ) / 9.0 ) * gap * uPixel;
          // Nothing sharper may run into it.
          float too = smoothstep( 0.45, 0.8, abs( defocus( texture2D( uDepth, at ).r ) ) / disc );
          colour += light( at ) * too;
          weight += too;
        }
        colour /= weight;
      }
      // Where it is sharp, lamps are held back, or their edges would be ragged. Out of focus, light counts in full.
      float hold = 0.12 * ( 1.0 - smoothstep( 0.5, 2.0, disc ) );
      gl_FragColor = vec4( colour, 1.0 ) / ( 1.0 + max( colour.r, max( colour.g, colour.b ) ) * hold );
    }`,
    { uShot: this.own.uShot, uPixel: this.own.uPixel, uTurn: { value: 0 }, ...this.focus },
  );

  private readonly print = pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uKept;
    uniform sampler2D uSum;
    uniform float uShare;
    vec3 together() {
      vec4 sum = texture2D( uSum, vUv );
      return mix( texture2D( uKept, vUv ).rgb, sum.rgb / sum.a, uShare );
    }
    ${graded}`,
    { uKept: { value: this.kept.texture }, uSum: { value: this.sum.texture }, uShare: { value: 0 }, ...this.film },
  );

  constructor(
    private readonly gl: WebGLRenderer,
    { page, taps, reach, fall = [0.3, 0.86], smears = true, rests = false }: LensOptions,
  ) {
    this.smears = smears;
    this.rests = rests;
    this.shot = new WebGLRenderTarget(4, 4, { type: HalfFloatType, magFilter: LinearFilter, minFilter: LinearFilter, samples: 4 });
    this.shot.depthTexture = this.focus.uDepth.value = new DepthTexture(4, 4);
    this.glow = Array.from({ length: reach }, buffer);
    const { r, g, b } = page.clone().convertLinearToSRGB();
    this.film.uPage.value.set(r, g, b);
    this.film.uFall.value.set(...fall);
    // Discs of light, gathered along a sunflower spiral. A pixel takes in all that its own disc covers of what lies
    // as deep or deeper. Things in front of it reach over with discs of their own, each spread thin over its area.
    // Both sides of an outline so meet at half and half. What is sharp keeps to itself and costs nothing.
    this.blur = pass(
      /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D uHalf;
      uniform sampler2D uCoarse;
      uniform sampler2D uNear;
      uniform sampler2D uDepth;
      uniform vec2 uTexel;
      ${stretch}
      ${travel}
      void main() {
        vec4 centre = texture2D( uHalf, vUv );
        float own = abs( centre.a );
        float reach = min( max( own, - texture2D( uNear, vUv ).a ) * 1.08, 16.0 );
        // What the camera sweeps past is smeared already. A slow move keeps most of its sharpness.
        float smear = uOpen > 0.0 ? 0.45 * length( travel( texture2D( uDepth, vUv ).r, uTexel ) ) : 0.0;
        if ( reach < 0.4 ) { gl_FragColor = vec4( centre.rgb, smear ); return; }
        vec4 behind = vec4( centre.rgb, 1.0 );
        vec4 front = vec4( 0.0 );
        float widest = own;
        // Each pixel turns the spiral differently, in a pattern that evens out over 3 x 3 pixels.
        float dither = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
        float turn = 6.2831853 * dither;
        for ( int i = 0; i < TAPS; i ++ ) {
          // Closer together near the middle, where small discs have to be found, and each worth the area it stands for.
          float area = sqrt( ( float( i ) + 0.5 ) / float( TAPS ) );
          float radius = reach * area * sqrt( area );
          turn += 2.39996323;
          vec2 at = gl_FragCoord.xy + vec2( cos( turn ), sin( turn ) ) * radius;
          // Whole pixels only. Anything read between two of them would have a disc that nothing in the picture has.
          // Further out the samples leave gaps, so each of them covers more.
          vec4 s = radius > 4.0 + dither * 2.0
            ? texelFetch( uCoarse, clamp( ivec2( at * 0.5 ), ivec2( 0 ), textureSize( uCoarse, 0 ) - 1 ), 0 )
            : texelFetch( uHalf, clamp( ivec2( at ), ivec2( 0 ), textureSize( uHalf, 0 ) - 1 ), 0 );
          float size = abs( s.a );
          float nearer = smoothstep( 0.2, 0.8, centre.a - s.a );
          float over = nearer * smoothstep( radius - 0.75, radius + 0.75, size ) * smoothstep( 1.5, 3.5, size );
          front += vec4( s.rgb, 1.0 ) * over * area / max( size * size, 1.0 );
          behind += vec4( s.rgb, 1.0 ) * ( 1.0 - nearer ) * smoothstep( radius - 0.75, radius + 0.75, own ) * area;
          widest = max( widest, size * over );
        }
        float cover = min( front.a * 1.5 * reach * reach / float( TAPS ), 1.0 );
        // Mixed as the eye weighs them, or the end of a lamp would fray where a few samples decide between black and white.
        vec3 back = behind.rgb / behind.a;
        vec3 ahead = front.rgb / max( front.a, 1e-5 );
        back /= 1.0 + max( back.r, max( back.g, back.b ) );
        ahead /= 1.0 + max( ahead.r, max( ahead.g, ahead.b ) );
        gl_FragColor = vec4( stretch( mix( back, ahead, cover ) ), max( widest, smear ) );
      }`,
      { uHalf: { value: null }, uCoarse: { value: null }, uNear: { value: null }, uDepth: this.focus.uDepth, uTexel: { value: new Vector2() }, ...this.shutter },
      { TAPS: taps },
    );
    this.grow.blending = NormalBlending;
    this.grow.transparent = true;
    this.add.blendSrc = this.add.blendDst = OneFactor;
  }

  /** In real pixels. */
  setSize(width: number, height: number, square = Math.min(width, height)) {
    this.square = square;
    // Very long pictures are framed like the stills: no darker towards the far ends than a common 16:9 or 2:3 one.
    this.film.uShape.value.set(Math.min(width / square, 1.78), Math.min(height / square, 1.5));
    if (this.shot.width === width && this.shot.height === height) return;
    this.shot.setSize(width, height);
    this.kept.setSize(width, height);
    this.sum.setSize(width, height);
    this.taken = this.shown = 0;
    let w = Math.max(2, width >> 1);
    let h = Math.max(2, height >> 1);
    this.half.setSize(w, h);
    this.soft.setSize(w, h);
    this.coarse.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
    for (const level of this.glow) {
      w = Math.max(2, w >> 1);
      h = Math.max(2, h >> 1);
      level.setSize(w, h);
    }
  }

  /** Side of that square in real pixels. */
  get side() {
    return this.square;
  }

  /** Builds every shader ahead of the first frame, each for the kind of target it draws into. */
  async compile(scene: Scene, camera: Camera) {
    const { gl } = this;
    const jobs: (() => Promise<unknown>)[] = [];
    scene.traverse((thing) => {
      if (!("material" in thing)) return;
      jobs.push(() => {
        gl.setRenderTarget(this.shot);
        return gl.compileAsync(thing, camera, scene);
      });
    });
    const passes = [this.prepare, this.gather, this.blur, this.shrink, this.grow, ...(this.rests ? [this.keep, this.add] : [])];
    jobs.push(...passes.map((material) => () => compilePass(gl, material, this.half)));
    jobs.push(...[this.develop, ...(this.rests ? [this.print] : [])].map((material) => () => compilePass(gl, material, null)));
    await inTurn(jobs);
  }

  /** Notes how the camera has moved since the last frame, and for how much of that way the shutter is open. */
  private expose(camera: PerspectiveCamera, distance: number, seconds: number) {
    const { uBefore, uOpen } = this.shutter;
    now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    uBefore.value.copy(now).invert().premultiply(this.before);
    // How far the corners and the middle travel, at the distance that is in focus.
    const depth = probe.set(0, 0, -distance).applyMatrix4(camera.projectionMatrix).z;
    let way = 0;
    for (const [x, y] of places) {
      probe.set(x, y, depth).applyMatrix4(uBefore.value);
      way = Math.max(way, Math.hypot(probe.x - x, probe.y - y) / 2);
    }
    const passed = seconds - this.seen;
    this.taken = 0;
    this.shown = Math.max(0, this.shown - Math.max(passed, 0) / RETURN);
    const open = this.smears && passed > 0 && way < CUT ? Math.min(SHUTTER / passed, 2) : 0;
    uOpen.value = way * open * this.shot.width > 1 ? open : 0;
    this.before.copy(now);
    this.seen = seconds;
  }

  render(scene: Scene, camera: PerspectiveCamera, focus: Optics, seconds: number) {
    const { gl, shot, half, coarse, soft, glow, prepare, gather, blur, shrink, grow, develop } = this;
    gl.setRenderTarget(shot);
    gl.render(scene, camera);
    this.expose(camera, focus.distance, seconds);

    const clears = gl.autoClear;
    gl.autoClear = false;
    prepare.uniforms.uShot!.value = shot.texture;
    prepare.uniforms.uTexel!.value.set(1 / shot.width, 1 / shot.height);
    const spread = focus.aperture * this.square * 0.5;
    this.focus.uOptics.value.set(camera.near, camera.far, focus.distance, spread);
    paint(gl, prepare, half);

    let from = half;
    for (const level of glow) {
      shrink.uniforms.uFrom!.value = from.texture;
      shrink.uniforms.uTexel!.value.set(1 / from.width, 1 / from.height);
      paint(gl, shrink, level);
      from = level;
    }

    const blurred = spread > 0.3;
    if (blurred) {
      gather.uniforms.uHalf!.value = half.texture;
      paint(gl, gather, coarse);
      blur.uniforms.uHalf!.value = half.texture;
      blur.uniforms.uCoarse!.value = coarse.texture;
      blur.uniforms.uNear!.value = glow[2]!.texture;
      blur.uniforms.uTexel!.value.set(1 / half.width, 1 / half.height);
      paint(gl, blur, soft);
    }

    for (let i = glow.length - 1; i > 0; i--) {
      const level = glow[i]!;
      grow.uniforms.uFrom!.value = level.texture;
      grow.uniforms.uTexel!.value.set(1 / level.width, 1 / level.height);
      paint(gl, grow, glow[i - 1]!);
    }

    const { own, film } = this;
    own.uShot.value = shot.texture;
    own.uSoft.value = blurred ? soft.texture : null;
    own.uTexel.value.set(1 / soft.width, 1 / soft.height);
    own.uPixel.value.set(1 / shot.width, 1 / shot.height);
    own.uSum.value = this.shown > 0 ? this.sum.texture : null;
    own.uLast.value = this.shown;
    film.uGlow.value = glow[0]!.texture;
    film.uTime.value = seconds;
    paint(gl, develop, null);
    gl.autoClear = clears;
  }

  /**
   * Goes on with a picture that stands still, as a long exposure does: each time the scene is seen through another spot
   * of the lens and a fraction of a pixel to the side, and all that light adds up. Blur then falls behind outlines as it
   * does in a camera, and fine detail no longer flickers. Meant to be called once per frame in place of `render`, for as
   * long as it returns true. `ahead` draws what the scene itself needs first, such as what shows in a mirror, and is
   * told which exposure it is for.
   */
  refine(scene: Scene, camera: PerspectiveCamera, focus: Optics, seconds: number, ahead?: (exposure: number) => void) {
    const { gl, shot, sum, add, print } = this;
    const more = this.taken < EXPOSURES;
    const clears = gl.autoClear;
    if (more) {
      if (this.taken === 0) paint(gl, this.keep, this.kept);
      whole.copy(camera.projectionMatrix);
      const { elements } = camera.projectionMatrix;
      const [across, up] = [elements[0]!, elements[5]!];
      // As wide open as makes the blur of the live picture.
      const open = (focus.aperture * this.square * focus.distance * 2) / (up * shot.height);
      const [x, y] = spot(this.taken).map((share) => share * open) as [number, number];
      const aside = (share: number) => ((this.taken * share + 0.5) % 1) - 0.5;
      // Only the way to the picture changes. Seen from the middle of the lens as before, reflections stay where they are.
      elements[8]! -= (across * x) / focus.distance + (aside(0.7548776662) * 2) / shot.width;
      elements[9]! -= (up * y) / focus.distance + (aside(0.569840291) * 2) / shot.height;
      elements[12]! -= across * x;
      elements[13]! -= up * y;
      ahead?.(this.taken);
      gl.setRenderTarget(shot);
      gl.render(scene, camera);
      camera.projectionMatrix.copy(whole);
      add.uniforms.uTurn!.value = this.taken * 1.7;
      add.blending = this.taken === 0 ? NoBlending : CustomBlending;
      gl.autoClear = false;
      paint(gl, add, sum);
      this.taken += 1;
      this.shown = MathUtils.smoothstep(this.taken, showing.from, showing.to);
      this.seen = seconds;
    }
    gl.autoClear = false;
    print.uniforms.uShare!.value = this.shown;
    this.film.uTime.value = seconds;
    paint(gl, print, null);
    gl.autoClear = clears;
    return more;
  }

  dispose() {
    for (const target of [this.shot, this.half, this.coarse, this.soft, this.kept, this.sum, ...this.glow]) target.dispose();
    this.shot.depthTexture?.dispose();
    for (const material of [this.prepare, this.gather, this.blur, this.shrink, this.grow, this.develop, this.keep, this.add, this.print]) material.dispose();
  }
}
