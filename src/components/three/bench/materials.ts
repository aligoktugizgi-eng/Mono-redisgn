import { DoubleSide, ShaderMaterial, type Color, type IUniform, type Texture, type Vector4 } from "three";
import { trowel, type Shared, type SheetLook } from "../floor/materials";
import { course, HALL, studio } from "../floor/studio";
import { expose, pass } from "../lens";
import { POINTS, shape, SLICES } from "./rubber";

/** Where everything on the stage is, for every shader: what stands around casts shadows and shows in what shines. */
export interface Things {
  /** Middle and radius of each slice of the ring, and a ball around the whole of it. */
  uCore: IUniform<Vector4[]>;
  uMiddle: IUniform<Vector4>;
  /** Light on the floor as a share of what arrives with nothing in the way, and half the side of that picture in metres. */
  uMap: IUniform<Texture | null>;
  uSpan: IUniform<number>;
  /** What the floor gives back, by colour. */
  uGround: IUniform<Color>;
  /** -1 while things are drawn for their mirror image in the floor. */
  uFlip: IUniform<number>;
}

export interface Pictures {
  skin: Texture;
  open: Texture;
  resin: Texture;
  /** What everything here mirrors, with the first row on top. The others have it at the bottom. */
  hall: Texture;
}

const things = /* glsl */ `
  #define ABOVE 0
  ${course}
  ${studio}
  #define SLICES ${SLICES}
  #define FLOOR 0
  #define RING 1
  uniform vec4 uCore[ SLICES ];
  uniform vec4 uMiddle;
  /** What the resin of the ring swallows per metre, by the radius it has there. Pulled thin, its pigment is spread out. */
  vec3 swallow( float radius ) {
    return vec3( 14.8, 13.6, 11.9 ) * exp( 3.4 * min( radius / ${shape.tube} - 1.0, 0.0 ) );
  }
  /** Sizes of both lamps, seen from the stage. */
  const vec2 WIDE = vec2( 0.11, 0.17 );
  const vec3 UP = vec3( 0.0, 1.0, 0.0 );

  /** Closest approach of a ray and a rod: how far apart, then how far along the ray and along the rod. */
  vec3 approach( vec3 p, vec3 d, vec3 a, vec3 b ) {
    vec3 ab = b - a;
    vec3 ap = p - a;
    float along = dot( d, ab );
    float size = dot( ab, ab );
    float from = dot( ap, d );
    float s = clamp( ( dot( ap, ab ) - from * along ) / max( size - along * along, 1e-6 ), 0.0, 1.0 );
    float t = max( s * along - from, 0.0 );
    return vec3( length( ap + d * t - ab * s ), t, s );
  }

  /** Whether a slice of the ring is too close to where we are on it to stand in the way. */
  bool beside( int i, float slice ) {
    float away = abs( float( i ) + 0.5 - slice );
    return min( away, float( SLICES ) - away ) < 5.0;
  }

  /** Share of a lamp that reaches a place past whatever stands around. \`slice\` is where we are on the ring. */
  float passes( vec3 p, vec3 to, float wide, float slice ) {
    float free = 1.0;
    vec3 c = uMiddle.xyz - p;
    float t = max( dot( c, to ), 0.0 );
    if ( length( c - to * t ) < uMiddle.w + 0.1 + 2.0 * wide * t ) {
      float most = 0.0;
      for ( int i = 0; i < SLICES; i ++ ) {
        #if OWN == RING
          if ( beside( i, slice ) ) continue;
        #endif
        vec4 a = uCore[ i ], b = uCore[ ( i + 1 ) % SLICES ];
        vec3 near = approach( p, to, a.xyz, b.xyz );
        if ( near.y <= 0.0 ) continue;
        float r = mix( a.w, b.w, near.z );
        float soft = 0.003 + wide * near.y;
        most = max( most, past( r - near.x, soft ) + past( r + near.x, soft ) - 1.0 );
      }
      free *= 1.0 - most;
    }
    return free;
  }

  #if OWN != FLOOR
    uniform sampler2D uMap;
    uniform float uSpan;
    uniform vec3 uGround;

    /** Light that the floor sends up from around a place. */
    vec3 ground( vec2 at, float blur ) {
      vec3 light = lit( vec3( at.x, 0.0, at.y ), UP );
      vec2 uv = at / ( 2.0 * uSpan ) + 0.5;
      float inside = step( max( abs( uv.x - 0.5 ), abs( uv.y - 0.5 ) ), 0.5 );
      light *= mix( vec3( 1.0 ), textureLod( uMap, uv, clamp( log2( blur * 90.0 + 1.0 ), 0.0, 6.0 ) ).rgb, inside );
      return uGround * light * exp( - max( length( at ) - 1.9, 0.0 ) * 0.4 );
    }

    /** Light on a dull place of a thing. */
    vec3 gathered( vec3 p, vec3 n, float slice ) {
      vec3 o = toRig( p );
      vec3 m = toRig( n );
      vec3 toKey = KEY_AT - o;
      vec3 toRim = RIM_AT - o;
      float key = KEY * lamp( toKey, m, KEY_TO );
      float rim = RIM * lamp( toRim, m, RIM_TO );
      if ( key > 0.0 ) key *= passes( p, normalize( fromRig( toKey ) ), WIDE.x, slice );
      if ( rim > 0.0 ) rim *= passes( p, normalize( fromRig( toRim ) ), WIDE.y, slice );
      vec3 light = WHITE * ( key + KICK * lamp( KICK_AT - o, m, KICK_TO ) + 0.13 * ( 1.0 + n.y ) ) + COOL * ( rim + 0.02 * ( 1.0 + n.y ) );
      // The floor gives a little back, less the closer it is, because less light gets in there.
      float open = clamp( p.y * 3.2, 0.0, 1.0 );
      return light * uPower * mix( 0.45, 1.0, max( open, n.y ) ) + ground( p.xz + n.xz * p.y, 0.4 + p.y ) * ( 0.5 - 0.5 * n.y ) * open;
    }

    /** What a shining thing mirrors: lamps and hall, the lit floor, and the things next to it. */
    vec3 around( vec3 p, vec3 r, float rough, float facing, float slice ) {
      float a = 0.004 + rough * rough;
      vec3 light = seen( p, r, rough, facing );
      if ( r.y < 0.0 ) {
        float t = p.y / max( - r.y, 0.02 );
        light += ground( p.xz + r.xz * t, a * t * 2.0 ) * smoothstep( 0.0, 0.06 + a, - r.y );
      }
      #if OWN != RING
      {
        vec3 c = uMiddle.xyz - p;
        float along = max( dot( c, r ), 0.0 );
        if ( length( c - r * along ) < uMiddle.w + 0.05 ) {
          float most = 0.0;
          float nearest = 1e3;
          vec3 at = vec3( 0.0 ), n = UP;
          for ( int i = 0; i < SLICES; i ++ ) {
            vec4 from = uCore[ i ], to = uCore[ ( i + 1 ) % SLICES ];
            vec3 near = approach( p, r, from.xyz, to.xyz );
            if ( near.y <= 0.0 ) continue;
            float w = mix( from.w, to.w, near.z );
            float hit = past( w - near.x, 0.002 + a * near.y );
            most = max( most, hit );
            // Of all rods it meets, the first one counts.
            float depth = near.y + ( 1.0 - hit );
            if ( depth < nearest ) {
              nearest = depth;
              float front = near.y - sqrt( max( w * w - near.x * near.x, 0.0 ) );
              at = p + r * front;
              n = normalize( at - mix( from.xyz, to.xyz, near.z ) );
            }
          }
          if ( most > 0.004 ) {
            vec3 body = vec3( 0.0046, 0.0064, 0.0095 ) * lit( at, n ) * 1.6 + fresnel( 0.045, max( - dot( r, n ), 0.0 ) ) * hall( at, reflect( r, n ), 0.12, 1.0 );
            light = mix( light, body, most );
          }
        }
      }
      #endif
      return light;
    }
  #endif
`;

/** A surface that curves away within a pixel reflects as if it were rougher. Without this, highlights along outlines break up into dots. */
const steady = /* glsl */ `
  float steady( float rough, vec3 n ) {
    vec3 x = dFdx( n ), y = dFdy( n );
    return sqrt( rough * rough + min( 0.45 * ( dot( x, x ) + dot( y, y ) ), 0.16 ) );
  }
`;

/**
 * A round groove within one pixel: the share of the pixel it takes up, how far it leans there on average and how
 * much that varies. Looked up at a single point instead, a groove as narrow as a pixel breaks up into dots.
 * Both numbers count from the middle of the groove to its edge.
 */
const grooved = /* glsl */ `
  vec3 grooved( float across, float pixel ) {
    // Never quite sharp, so that the edges stay round.
    pixel = max( pixel, 0.4 );
    float a = clamp( across - 0.5 * pixel, -1.0, 1.0 ), b = clamp( across + 0.5 * pixel, -1.0, 1.0 );
    vec3 all = vec3( b - a, 0.5 * ( b * b - a * a ), ( b * b * b - a * a * a ) / 3.0 ) / pixel;
    return vec3( all.xy, all.z - all.y * all.y );
  }
`;

const OWN = { floor: 0, ring: 1 };

/** The eye. For the mirror image it looks up from below the floor. */
const eye = /* glsl */ `
  uniform float uFlip;
  #define EYE vec3( cameraPosition.x, cameraPosition.y * uFlip, cameraPosition.z )
`;

function material(own: keyof typeof OWN, vertexShader: string, fragmentShader: string, uniforms: Record<string, IUniform>) {
  // Seen in the floor, things are inside out, so both sides are drawn.
  return new ShaderMaterial({ defines: { OWN: OWN[own], HALL, VEIL: "0.03" }, uniforms, vertexShader, fragmentShader: things + eye + steady + grooved + fragmentShader, side: DoubleSide });
}

/** The ring is a spline over the points that the physics moves. Both corners and light come from it, so it is round however it bends. */
const ringVertex = /* glsl */ `
  uniform sampler2D uCage;
  uniform float uFlip;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vPlace;
  varying vec4 vRod;
  uniform vec4 uCore[ ${SLICES} ];

  vec4 spline( float t ) {
    float s = 1.0 - t;
    return vec4( s * s * s, 4.0 - 6.0 * t * t + 3.0 * t * t * t, 4.0 - 6.0 * s * s + 3.0 * s * s * s, t * t * t ) / 6.0;
  }
  vec4 slope( float t ) {
    float s = 1.0 - t;
    return vec4( - s * s, 3.0 * t * t - 4.0 * t, 1.0 + 2.0 * t - 3.0 * t * t, t * t ) * vec4( 0.5, 0.5, 0.5, 0.5 );
  }

  void main() {
    vPlace = position.xy;
    vec2 at = position.xy * vec2( ${SLICES}.0, ${POINTS}.0 );
    ivec2 from = ivec2( floor( at ) );
    vec2 t = fract( at );
    vec4 wu = spline( t.x ), wv = spline( t.y ), du = slope( t.x ), dv = slope( t.y );
    vec3 p = vec3( 0.0 ), alongU = vec3( 0.0 ), alongV = vec3( 0.0 );
    for ( int i = 0; i < 4; i ++ ) {
      for ( int j = 0; j < 4; j ++ ) {
        vec3 c = texelFetch( uCage, ( from + ivec2( i + ${SLICES - 1}, j + ${POINTS - 1} ) ) % ivec2( ${SLICES}, ${POINTS} ), 0 ).xyz;
        p += c * wu[ i ] * wv[ j ];
        alongU += c * du[ i ] * wv[ j ];
        alongV += c * wu[ i ] * dv[ j ];
      }
    }
    vWorld = p;
    vNormal = cross( alongV, alongU );
    vec4 a = uCore[ from.x % ${SLICES} ], b = uCore[ ( from.x + 1 ) % ${SLICES} ];
    vRod = mix( a, b, t.x );
    gl_Position = projectionMatrix * viewMatrix * vec4( p.x, p.y * uFlip, p.z, 1.0 );
  }
`;

/**
 * Elastic resin, so dark that it looks black until it is stretched: pulled thin, it lets more light through.
 * Two long cuts sweep over it, as in the ring of the logo.
 */
export const rubberMaterial = (shared: Shared, scene: Things, { resin }: Pictures, cage: Texture) =>
  material(
    "ring",
    ringVertex,
    /* glsl */ `
    uniform sampler2D uResin;
    varying vec3 vWorld;
    varying vec3 vNormal;
    varying vec2 vPlace;
    /** Middle and radius of the slice we are on. */
    varying vec4 vRod;

    void main() {
      vec3 g = normalize( vNormal );
      vec3 v = normalize( EYE - vWorld );
      float slice = vPlace.x * float( SLICES );
      vec3 round_ = normalize( vWorld - vRod.xyz );
      vec3 axis = normalize( cross( g, dFdx( vPlace.y ) * dFdy( vWorld ) - dFdy( vPlace.y ) * dFdx( vWorld ) ) + 1e-6 );

      // Two cuts, half a turn apart. Each starts on the outside, runs over the top and ends on the inside.
      float groove = 0.0;
      float lean = 0.0;
      float vary = 0.0;
      vec2 round1 = vec2( dFdx( vPlace.x ), dFdy( vPlace.x ) ), round2 = vec2( dFdx( vPlace.y ), dFdy( vPlace.y ) );
      for ( int i = 0; i < 2; i ++ ) {
        float along = fract( vPlace.x - 0.09 - 0.5 * float( i ) ) / 0.62;
        if ( along > 1.0 ) continue;
        float path = 0.25 + 0.5 * smoothstep( 0.0, 1.0, along );
        // The same on the underside, for when it lies the other way up.
        float v0 = vPlace.y > 0.75 ? 1.5 - vPlace.y : vPlace.y < 0.25 ? 0.5 - vPlace.y : vPlace.y;
        float away = ( v0 - path ) * 6.2832 * vRod.w;
        float wide = 0.0065 * smoothstep( 0.0, 0.16, along ) * smoothstep( 1.0, 0.84, along );
        if ( wide < 1e-4 ) continue;
        float turned = v0 == vPlace.y ? 1.0 : -1.0;
        // The groove runs at a slant, so both directions count for the width of a pixel.
        float px = length( turned * round2 - 4.839 * along * ( 1.0 - along ) * round1 ) * 6.2832 * vRod.w;
        vec3 cut = grooved( away / wide, px / wide ) * smoothstep( 0.15, 0.6, wide / px );
        groove = max( groove, cut.x );
        lean += cut.y * turned;
        vary += cut.z;
      }
      vec3 over = normalize( cross( axis, g ) );
      vec3 fine = texture2D( uResin, vPlace * vec2( 7.0, 2.0 ) ).rgb;
      vec3 broad = texture2D( uResin, vPlace * vec2( 2.0, 1.0 ) + 0.3 ).rgb;
      vec3 whole = normalize( g + ( over * ( broad.r - 0.5 ) + axis * ( broad.g - 0.5 ) ) * 0.012 + ( over * ( fine.r - 0.5 ) + axis * ( fine.g - 0.5 ) ) * 0.004 );
      vec3 n = normalize( whole + over * lean * 0.7 );
      float facing = max( dot( n, v ), 0.0 );
      float rough = steady( 0.10 + 0.05 * broad.b + 0.25 * groove, whole );
      rough = sqrt( rough * rough + vary );

      // Through the resin: bent on the way in, swallowed on its way, bent again on the way out.
      vec3 d = refract( -v, n, 0.667 );
      float flat_ = max( 1.0 - dot( d, axis ) * dot( d, axis ), 0.25 );
      float chord = 2.0 * vRod.w * max( - dot( d, round_ ), 0.02 ) / flat_;
      vec3 q = vWorld + d * chord;
      vec3 far = normalize( q - vRod.xyz - axis * dot( q - vRod.xyz, axis ) );
      // Where it meets the far side at a slant it is thrown back inside. The change is gradual, or an edge would show.
      vec3 out_ = normalize( mix( reflect( d, -far ), refract( d, -far, 1.5 ), smoothstep( 0.745, 0.93, dot( d, far ) ) ) );
      vec3 swallows = swallow( vRod.w );
      vec3 through = exp( - swallows * chord ) * around( vec3( q.x, max( q.y, 0.004 ), q.z ), out_, 0.25, 1.0, slice );

      // Light that enters on the lit side and scatters inside, further where the resin is thin.
      vec3 arrives = gathered( vWorld, normalize( n + g * 0.6 ), slice );
      vec3 behind = gathered( q, far, slice ) * exp( - swallows * chord * 0.55 );
      vec3 colour = vec3( 0.0034, 0.0047, 0.0070 ) * arrives + vec3( 0.0122, 0.0150, 0.0188 ) * behind + through * ( 1.0 - fresnel( 0.045, facing ) );
      colour *= 1.0 - 0.75 * groove;

      vec3 r = reflect( -v, n );
      if ( dot( r, g ) < 0.0 ) r = reflect( r, g );
      // The far ends of the lamps meet at the horizon. Sharp, they would look like a scratch.
      rough = mix( 0.42, rough, smoothstep( 0.0, 0.24, abs( r.y ) ) );
      // Lamps that something else stands in front of do not shine on it.
      // The mirror image is too coarse for the thin bright line along the outline.
      float line = uFlip < 0.0 ? smoothstep( 0.05, 0.32, facing ) : 1.0;
      colour += around( vWorld, r, rough, 1.0, slice ) * fresnel( 0.045, facing ) * ( 1.0 - 0.5 * rough ) * line;
      gl_FragColor = vec4( colour, 1.0 );
      ${expose}
    }`,
    { ...shared, ...scene, uResin: { value: resin }, uCage: { value: cage } },
  );

/** The light on the floor, seen from above: soft shadows of everything, and what gets through the ring. */
export const lightMaterial = (shared: Shared, scene: Things) =>
  pass(
    /* glsl */ `
    ${things}
    uniform float uSpan;
    varying vec2 vUv;

    float share( float a ) { return ( a + sin( a ) * cos( a ) ) * 0.31831; }

    /** Part of the sky that the ring hides from a place on the floor. Each piece counts as a rod, cut off by the horizon. */
    float byRing( vec3 p ) {
      float hidden = 0.0;
      for ( int i = 0; i < SLICES; i ++ ) {
        vec4 a = uCore[ i ], b = uCore[ ( i + 1 ) % SLICES ];
        vec3 rod = b.xyz - a.xyz;
        float tall = max( length( rod ), 1e-4 );
        rod /= tall;
        float start = dot( a.xyz - p, rod );
        vec3 foot = a.xyz - p - rod * start;
        float away = max( length( foot ), 1e-3 );
        float half_ = asin( min( 0.5 * ( a.w + b.w ) / away, 1.0 ) );
        float lean = acos( clamp( foot.y / away, -1.0, 1.0 ) );
        float cover = 0.5 * ( sin( min( lean + half_, 1.5708 ) ) - sin( min( lean - half_, 1.5708 ) ) );
        hidden += max( cover, 0.0 ) * ( share( atan( start + tall, away ) ) - share( atan( start, away ) ) );
      }
      return min( hidden, 1.0 );
    }

    float edge( vec3 a, vec3 b, vec3 up ) {
      vec3 c = cross( a, b );
      float s = length( c );
      return s < 1e-5 ? 0.0 : dot( up, c ) / s * acos( clamp( dot( a, b ), -1.0, 1.0 ) );
    }

    void main() {
      vec2 at = ( vUv - 0.5 ) * 2.0 * uSpan;
      vec3 p = vec3( at.x, 0.0, at.y );
      vec3 o = toRig( p );
      vec3 toKey = KEY_AT - o, toRim = RIM_AT - o;
      vec3 key = WHITE * KEY * lamp( toKey, UP, KEY_TO );
      vec3 rim = COOL * RIM * lamp( toRim, UP, RIM_TO );
      vec3 sky = WHITE * 0.26 + COOL * 0.04;
      vec3 d = normalize( fromRig( toKey ) );

      float roof = 1.0 - byRing( p );

      // A round rod of resin is a lens: what it lets through gathers in a line.
      vec3 through = vec3( 0.0 );
      vec3 c = uMiddle.xyz - p;
      float t = max( dot( c, d ), 0.0 );
      if ( length( c - d * t ) < uMiddle.w + 0.1 ) {
        for ( int i = 0; i < SLICES; i ++ ) {
          vec4 a = uCore[ i ], b = uCore[ ( i + 1 ) % SLICES ];
          vec3 near = approach( p, d, a.xyz, b.xyz );
          float r = mix( a.w, b.w, near.z );
          if ( near.x > r || near.y <= 0.0 ) continue;
          float in_ = near.x / r;
          float gather = 0.7 + 1.9 * exp( - in_ * in_ * 9.0 ) * smoothstep( 0.4 * r, 2.2 * r, near.y );
          through = max( through, exp( - swallow( r ) * 2.0 * r * sqrt( 1.0 - in_ * in_ ) ) * gather );
        }
      }
      float k = passes( p, d, WIDE.x, 0.0 );
      vec3 now = key * ( k + through * ( 1.0 - k ) ) + rim * passes( p, normalize( fromRig( toRim ) ), WIDE.y, 0.0 ) + sky * roof;
      gl_FragColor = vec4( now / ( key + rim + sky ), roof );
    }`,
    { ...shared, ...scene },
    { OWN: OWN.floor },
  );

export type Look = Pick<SheetLook, "body" | "rough" | "peel" | "mineral" | "ground" | "trowel">;

export interface GroundUniforms {
  /** The floor there was, and the one that spreads over it. */
  uLooks: IUniform<Look[]>;
  /** Where the new floor starts from, how far it has come, and how high its front stands. */
  uWave: IUniform<Vector4>;
  /** What stands on the floor, upside down, and how deep below it. */
  uMirror: IUniform<Texture | null>;
  uDeep: IUniform<Texture | null>;
  /** Size of the picture in pixels, then near and far plane of the camera. */
  uFrame: IUniform<Vector4>;
  /** Share of the height of the picture that a metre fills, a metre away. */
  uZoom: IUniform<number>;
  /** Turns the pattern in which the mirror image is blurred, so that it evens out over many exposures. */
  uTurn: IUniform<number>;
  uSpan: IUniform<number>;
  uMap: IUniform<Texture | null>;
}

/** The polished floor of the stage. It takes each of the four finishes and mirrors what stands on it, softer the higher it is. */
export const groundMaterial = (shared: Shared, scene: Things, { skin, open, resin }: Pictures, own: GroundUniforms, taps: number) =>
  new ShaderMaterial({
    defines: { OWN: OWN.floor, TAPS: taps, HALL },
    uniforms: { ...shared, ...scene, ...own, uResin: { value: resin }, uSkin: { value: skin }, uOpen: { value: open } },
    vertexShader: /* glsl */ `
    varying vec3 vWorld;
    void main() {
      vWorld = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4( vWorld, 1.0 );
    }`,
    fragmentShader: /* glsl */ `
    #include <packing>
    ${things}
    struct Look { vec3 body; float rough; vec2 peel; float mineral; float ground; float trowel; };
    uniform Look uLooks[ 2 ];
    uniform vec4 uWave;
    uniform sampler2D uResin;
    uniform sampler2D uSkin;
    uniform sampler2D uOpen;
    uniform sampler2D uMap;
    uniform float uSpan;
    uniform sampler2D uMirror;
    uniform highp sampler2D uDeep;
    uniform vec4 uFrame;
    uniform float uZoom;
    uniform float uTurn;
    varying vec3 vWorld;
    ${trowel}

    void main() {
      vec3 p = vec3( vWorld.x, 0.0, vWorld.z );
      vec2 at = p.xz;
      vec3 v = cameraPosition - p;
      float eye = length( v );
      v /= eye;
      vec3 fine = texture2D( uResin, at * 5.3 ).rgb;
      vec3 broad = texture2D( uResin, at * 0.43 + 0.31 ).rgb;

      // The new floor runs out from where something has landed.
      vec2 from = at - uWave.xy;
      float gone = length( from ) + ( broad.r - 0.5 ) * 0.16 + ( fine.g - 0.5 ) * 0.012;
      float front = uWave.z - gone;
      float fresh = smoothstep( -0.012, 0.012, front );
      Look a = uLooks[ 0 ], b = uLooks[ 1 ];
      vec3 body = mix( a.body, b.body, fresh );
      vec2 peel = mix( a.peel, b.peel, fresh );
      vec4 kind = mix( vec4( a.rough, a.mineral, a.ground, a.trowel ), vec4( b.rough, b.mineral, b.ground, b.trowel ), fresh );

      vec2 slope = ( fine.rg - 0.5 ) * peel.y * 0.6 + ( broad.rg - 0.5 ) * peel.x * 0.3;
      vec3 marks = vec3( 0.0 );
      if ( kind.w > 0.0 ) {
        marks = mix( trowelled( at, vec2( 0.8, 0.6 ), 0.13 ), trowelled( at, vec2( -0.5, 0.866 ), 0.41 ), smoothstep( 0.42, 0.58, broad.b ) ) * kind.w;
        slope += marks.xy * 0.034;
        marks.z += ( broad.r - 0.5 ) * 0.5 * kind.w;
      }
      // Its front stands up a little and settles behind.
      float lip = uWave.w * exp( - max( front, 0.0 ) * 9.0 ) * step( 0.0, front );
      slope += normalize( from + 1e-4 ) * ( exp( - front * front / 0.0009 ) * 0.5 + sin( front * 42.0 ) * 0.05 * lip ) * uWave.w;
      vec3 n = normalize( vec3( slope.x, 1.0, slope.y ) );

      float rough = kind.x * ( 0.82 + 0.36 * broad.b );
      body *= 0.72 + 0.56 * broad.b;
      if ( kind.y > 0.0 ) {
        vec2 plan = mat2( 0.82, 0.57, -0.57, 0.82 ) * at / ( 2.0 * HALF ) + 0.5;
        vec3 stone = mix( read( uSkin, plan ).rgb, read( uOpen, plan ).rgb, kind.z );
        stone *= 0.62 + 0.55 * stone.g;
        stone = mix( stone, stone * stone * 1.7 + stone * 0.22, 1.0 - smoothstep( 0.12, 0.5, kind.x ) );
        body = mix( body, stone, kind.y );
        rough = mix( rough, kind.x * ( 1.18 - 0.5 * stone.g ), kind.y );
      }
      body *= 1.0 - 0.95 * marks.z;
      rough *= 1.0 - 0.7 * marks.z;

      float facing = max( dot( n, v ), 0.0 );
      vec3 r = reflect( -v, n );
      r.y = abs( r.y );
      vec2 uv = at / ( 2.0 * uSpan ) + 0.5;
      vec2 rim = smoothstep( 0.5, 0.42, abs( uv - 0.5 ) );
      vec4 free = mix( vec4( 1.0 ), texture2D( uMap, uv ), rim.x * rim.y );
      vec3 colour = body * lit( p, UP ) * free.rgb;

      // The long lights are a soft sheen here, so what stands on the floor stays the brightest.
      vec3 mirror = hall( p, r, max( rough, 0.105 ), max( facing, 0.4 ) );
      mirror /= 1.0 + 0.5 * mirror.g;
      // What stands on the floor hangs below it in the mirror. Its light has come from as far above, and spreads on the way.
      vec2 here = gl_FragCoord.xy / uFrame.xy + n.xz * vec2( 0.35, 0.35 );
      float own = eye * dot( v, vec3( viewMatrix[ 0 ][ 2 ], viewMatrix[ 1 ][ 2 ], viewMatrix[ 2 ][ 2 ] ) );
      float spread = rough * rough * 1.6 + 0.0035;
      float dither = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
      vec2 lens_ = uZoom * vec2( uFrame.y / uFrame.x, 1.0 );
      float deep = 0.0;
      float found = 0.0;
      for ( int i = 0; i < 6; i ++ ) {
        float turn = ( float( i ) + dither ) * 2.39996323 + uTurn;
        vec2 to = vec2( cos( turn ) * 0.35, sin( turn ) ) * sqrt( ( float( i ) + 0.5 ) / 6.0 ) * spread * 1.2 * lens_ / own;
        float z = texture2D( uDeep, here + to ).r;
        if ( z >= 1.0 ) continue;
        deep += max( - perspectiveDepthToViewZ( z, uFrame.z, uFrame.w ) - own, 0.0 );
        found += 1.0;
      }
      if ( found > 0.0 ) {
        deep /= found;
        vec4 image = vec4( 0.0 );
        // Seen flat, the blur stretches towards the eye.
        vec2 wide = vec2( max( facing, 0.3 ), 1.0 ) * spread * deep * lens_ / ( own + deep );
        float lod = max( log2( wide.y * float( textureSize( uMirror, 0 ).y ) / sqrt( float( TAPS ) ) * 1.8 ), 0.0 );
        for ( int i = 0; i < TAPS; i ++ ) {
          float turn = ( float( i ) + dither ) * 2.39996323 + uTurn;
          image += textureLod( uMirror, here + vec2( cos( turn ), sin( turn ) ) * sqrt( ( float( i ) + 0.5 ) / float( TAPS ) ) * wide, lod );
        }
        image /= float( TAPS );
        vec3 seen_ = image.rgb / max( image.a, 1e-3 );
        seen_ /= max( 1.0 - max( seen_.r, max( seen_.g, seen_.b ) ), 0.02 );
        mirror = mix( mirror, seen_, image.a );
      }
      colour += mirror * fresnel( 0.043, facing ) * ( 1.0 - rough * 0.5 );
      // The hall falls away into the dark.
      float out_ = length( at );
      colour *= exp( - max( out_ - 1.9, 0.0 ) * 0.62 ) * smoothstep( 7.5, 3.0, out_ );
      gl_FragColor = vec4( colour, 1.0 );
      ${expose}
    }`,
  });
