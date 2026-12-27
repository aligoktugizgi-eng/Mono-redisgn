import { ShaderMaterial, type IUniform, type Texture, type Vector2, type Vector4 } from "three";
import type { Shared } from "../floor/materials";
import { course, studio } from "../floor/studio";
import { expose } from "../lens";

/** Depth of the ground below the level floor, how high the highest slab stands above it, and how far its shadow and mirror image go. */
export const depth = { ground: 0.1, reach: 0.42, near: 0.36 };

export interface PlanUniforms extends Shared {
  /** Ground concrete, and the ripples of a finished surface. */
  uStone: IUniform<Texture>;
  uRipple: IUniform<Texture>;
  /** Height of the slabs seen from straight above, from 0 at the ground to 1. */
  uTops: IUniform<Texture>;
  /** The highest slab within `depth.near` of a place, in a few large cells. Whatever lies as high has nothing above it. */
  uNear: IUniform<Texture>;
  /** Width and depth of the plan. */
  uPlan: IUniform<Vector2>;
  /** Markings painted on the whole floor and on the part that is looked at: picture, the part it covers, strength. */
  uZones: IUniform<Texture>;
  uZonesOn: IUniform<Vector4>;
  uNames: IUniform<Texture>;
  uNamesOn: IUniform<Vector4>;
  uPaint: IUniform<Vector2>;
  /** The laser that goes ahead while the floor is laid: how far it has come, and its strength. */
  uBeam: IUniform<Vector2>;
}

/** Side of the piece of ground concrete that the slabs are cut from, in metres of the plan. */
const GRAIN = 0.92;

const vertex = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vFace;
  #ifdef SLAB
    /** Middle, width and depth. The joints are taken off already. */
    attribute vec4 aPlace;
    attribute vec3 aSeed;
    /** Height of the top, and how brightly it is lit: 1 as it is, more when picked. */
    attribute vec2 aState;
    // Taken where the slab covers the pixel, not at a middle that may lie beside it.
    centroid varying vec2 vAt;
    varying vec2 vHalf;
    varying vec3 vSeed;
    varying vec2 vState;
  #endif
  void main() {
    vec3 world = position;
    #ifdef SLAB
      vAt = position.xz * aPlace.zw;
      vHalf = aPlace.zw * 0.5;
      vSeed = aSeed;
      vState = aState;
      world = vec3( aPlace.x + vAt.x, mix( - GROUND, aState.x, position.y ), aPlace.y + vAt.y );
    #endif
    vWorld = world;
    vFace = normal;
    gl_Position = projectionMatrix * viewMatrix * vec4( world, 1.0 );
  }
`;

const fragment = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vFace;
  uniform sampler2D uStone;
  uniform sampler2D uRipple;
  uniform sampler2D uTops;
  uniform sampler2D uNear;
  uniform vec2 uPlan;
  uniform vec2 uBeam;
  uniform sampler2D uZones;
  uniform vec4 uZonesOn;
  uniform sampler2D uNames;
  uniform vec4 uNamesOn;
  uniform vec2 uPaint;
  #ifdef SLAB
    // Taken where the slab covers the pixel, not at a middle that may lie beside it.
    centroid varying vec2 vAt;
    varying vec2 vHalf;
    varying vec3 vSeed;
    varying vec2 vState;
  #endif

  /** How high the floor stands at a place. Past its edge there is only the ground. */
  float topAt( vec2 at ) {
    vec2 uv = at / uPlan + 0.5;
    vec2 off = step( abs( uv - 0.5 ), vec2( 0.5 ) );
    return texture2D( uTops, uv ).r * REACH * off.x * off.y - GROUND;
  }

  float painted( sampler2D markings, vec4 on, vec2 at ) {
    vec2 uv = ( at - on.xy ) / on.zw + 0.5;
    vec2 off = step( abs( uv - 0.5 ), vec2( 0.5 ) );
    return texture2D( markings, uv ).r * off.x * off.y;
  }

  void main() {
    vec3 g = normalize( vFace );
    vec3 p = vWorld;
    vec3 v = normalize( cameraPosition - p );
    vec3 n = g;
    float dither = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
    // Where to look for neighbours from: a wall starts next to its own slab, not in it.
    vec2 foot = p.xz + g.xz * 0.02;

    #ifdef SLAB
      vec2 room = vHalf - abs( vAt );
      float drop = vState.x - p.y;
      bool level = g.y > 0.5;
      float edge = level ? min( room.x, room.y ) : drop;
      float px = max( fwidth( level ? min( room.x, room.y ) : drop ), 1e-4 );
      // Edges are ground round. Never thinner than a pixel, or they would sparkle.
      float round_ = min( max( 0.006, px * 1.3 ), 0.25 * min( vHalf.x, vHalf.y ) );
      if ( level ) {
        // Far edges turn away and are thinner than any pixel. Drawn, they would break into dots.
        vec2 e = ( 1.0 - clamp( room / round_, 0.0, 1.0 ) ) * smoothstep( -0.05, 0.25, sign( vAt ) * v.xz );
        n = normalize( vec3( sign( vAt.x ) * e.x * e.x, 1.0, sign( vAt.y ) * e.y * e.y ) );
        // No two slabs lie quite alike, so the long lights break a little from one to the next.
        vec2 lie = ( vSeed.xy - 0.5 ) * 0.009 + ( texture2D( uRipple, p.xz * 0.6 + vSeed.xy * 7.0 ).rg - 0.5 ) * 0.009;
        n = normalize( n + vec3( lie.x, 0.0, lie.y ) );
      } else {
        float e = 1.0 - clamp( drop / round_, 0.0, 1.0 );
        n = normalize( g + vec3( 0.0, e * e, 0.0 ) );
      }
      // Each slab is cut from its own place in the picture, away from the lines where the picture mirrors itself.
      vec2 size = level ? vHalf * 2.0 : vec2( abs( dot( vHalf * 2.0, vec2( g.z, g.x ) ) ), GROUND + REACH );
      vec2 run = level ? vAt : vec2( dot( vAt, vec2( g.z, - g.x ) ), p.y + GROUND - size.y * 0.5 );
      vec2 spare = max( 1.0 - size / GRAIN, 0.0 );
      vec2 cut = run / GRAIN + 0.5 + ( vSeed.xy - 0.5 ) * spare + floor( vSeed.yz * 6.0 );
      vec3 stone = texture2D( uStone, vSeed.x > 0.5 ? cut : cut.yx ).rgb;
      stone *= 0.62 + 0.55 * stone.g;
      // Polishing closes the pores: stone turns deeper and richer.
      if ( level ) stone = stone * stone * 1.7 + stone * 0.22;
      stone *= mix( 0.6, 1.2, vSeed.z );
      float rough = mix( 0.09, 0.19, fract( vSeed.z * 7.31 ) ) * ( 1.16 - 0.4 * stone.g );
      float paint = 0.0;
      if ( level ) {
        // Paint wears off the high grains first.
        if ( uPaint.x > 0.004 ) paint = painted( uZones, uZonesOn, p.xz ) * uPaint.x;
        if ( uPaint.y > 0.004 ) paint = max( paint, painted( uNames, uNamesOn, p.xz ) * uPaint.y );
        paint *= 0.97 - 0.3 * smoothstep( 0.4, 0.8, stone.g );
        stone = mix( stone, vec3( 0.86, 0.87, 0.88 ), paint );
        rough = mix( rough, 0.24, paint );
      } else rough = 0.42;
      float lit_ = vState.y * ( 1.0 + 0.5 * paint );
    #else
      // The ground around the plan, lost in the dark a few steps away.
      vec2 past = max( abs( p.xz ) - uPlan * 0.5, 0.0 );
      float lit_ = max( 0.47 * exp( - length( past ) * 1.9 ) - 0.02, 0.0 );
      if ( lit_ == 0.0 && uBeam.y == 0.0 ) {
        gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
        ${expose}
        return;
      }
      vec3 stone = vec3( 0.022, 0.024, 0.028 );
      vec2 lie = ( texture2D( uRipple, p.xz * 0.35 ).rg - 0.5 ) * 0.02;
      n = normalize( vec3( lie.x, 1.0, lie.y ) );
      float rough = 0.3;
    #endif

    // Neighbours that stand higher close off part of the sky.
    float peak = texture2D( uNear, p.xz / uPlan + 0.5 ).r * REACH - GROUND - p.y;
    bool below = peak > 0.004;
    float shut = 0.0;
    if ( below ) for ( int i = 0; i < SKY; i ++ ) {
      float turn = ( float( i ) + 0.25 ) * 6.2831853 / float( SKY );
      float r = ( i & 1 ) == 0 ? 0.045 : 0.12;
      shut += clamp( ( topAt( foot + vec2( cos( turn ), sin( turn ) ) * r ) - p.y ) / r, 0.0, 1.6 );
    }
    float open = 1.0 / ( 1.0 + shut * 3.0 / float( SKY ) );

    // The lamps are placed for a model half this size.
    vec3 o = toRig( p );
    vec3 m = toRig( n );
    vec3 s = o * 0.55;
    vec3 toKey = KEY_AT - s;
    vec2 lean = fromRig( toKey ).xz / toKey.y;
    float key = 1.0;
    if ( below ) for ( int i = 0; i < STEPS; i ++ ) {
      float rise = peak * ( float( i ) + 0.6 ) / float( STEPS );
      key = min( key, 1.0 - smoothstep( -0.008, 0.012 + rise * 0.16, topAt( foot + lean * rise ) - p.y - rise ) );
    }
    vec3 light = WHITE * 62.0 * lamp( toKey, m, KEY_TO ) * key;
    light += ( COOL * 23.0 * lamp( RIM_AT - s, m, RIM_TO ) + WHITE * 5.0 * lamp( KICK_AT - s, m, KICK_TO ) ) * open;
    light += WHITE * 0.25 * clamp( ( dot( m, vec3( 0.0, 0.707, -0.707 ) ) + 0.25 ) * 1.05, 0.0, 1.0 ) * open;
    light += COOL * 0.035 * ( 0.6 + 0.4 * n.y ) * open;
    light = light * uPower + byHand( o, m ) * mix( 0.4, 1.0, open );

    // What the polish mirrors: the lamps of the hall, unless a higher slab stands in front of them.
    vec3 r = reflect( - v, n );
    float facing = max( dot( n, v ), 0.0 );
    float far = max( length( r.xz ), 1e-3 );
    float climb = max( r.y, 0.02 ) / far;
    float free = 1.0;
    if ( below ) for ( int i = 0; i < STEPS; i ++ ) {
      float t = min( peak / climb, 0.7 ) * ( float( i ) + 0.6 + dither * 0.6 ) / float( STEPS );
      free = min( free, 1.0 - smoothstep( -0.006, 0.006 + t * rough * rough * 3.0, topAt( foot + r.xz / far * t ) - p.y - t * climb ) );
    }
    // Flat tops mirror only the ceiling. Edges and walls catch the lamps as well.
    vec3 mirrored = hall( p, r, rough, facing );
    if ( n.y < 0.985 ) mirrored += lamps( p, r, rough );
    mirrored *= mix( 0.12, 1.0, free ) * mix( open, 1.0, 0.25 );

    vec3 colour = stone * light * lit_ + mirrored * fresnel( 0.05, facing ) * mix( lit_, 1.0, 0.3 );
    #ifdef SLAB
      // A wall is dark where it meets the next slab.
      if ( ! level ) colour *= 0.18 + 0.82 * smoothstep( -0.01, 0.12, p.y - topAt( foot ) );
      // Picked slabs carry a fine line of light along their edges.
      float on = smoothstep( 0.72, 1.1, vState.y );
      float line = 1.0 - smoothstep( 0.0022, max( 0.0022, px * 0.45 ) + px * 1.2, edge );
      colour += vec3( 0.88, 0.94, 1.0 ) * ( line * 0.34 + exp( - edge * 38.0 ) * 0.035 ) * on;
    #else
      colour *= lit_;
    #endif
    float sweep = dot( p.xz, COURSE ) - uBeam.x;
    colour += vec3( 0.88, 0.94, 1.0 ) * ( exp( - sweep * sweep / 0.00016 ) * 0.9 + exp( - abs( sweep ) * 13.0 ) * 0.06 ) * uBeam.y * lit_;
    gl_FragColor = vec4( colour, 1.0 );
    ${expose}
  }
`;

/** Polished concrete as far as the plan reaches, or the ground around it. */
export const planMaterial = (uniforms: PlanUniforms & { uHand: IUniform<Vector4> }, slab: boolean, careful: boolean) =>
  new ShaderMaterial({
    defines: {
      ABOVE: 0,
      GROUND: depth.ground.toFixed(3),
      REACH: depth.reach.toFixed(3),
      GRAIN: GRAIN.toFixed(3),
      SKY: careful ? 6 : 8,
      STEPS: careful ? 7 : 12,
      ...(slab ? { SLAB: "" } : {}),
    },
    uniforms: uniforms as unknown as Record<string, IUniform>,
    vertexShader: vertex,
    fragmentShader: course + studio + fragment,
  });
