/**
 * The photo studio around the floor model, solved exactly in the shader.
 *
 * Real floors look real because long ceiling lights stretch across them. Each light here is a
 * rectangle in space: a surface finds where its reflection lands and how far the finish blurs it.
 * Layers shade each other the same way, so shadows soften with height and never show pixels.
 * There is no environment map, no shadow map and no extra pass, which keeps phones fast.
 */
export const studio = /* glsl */ `
  #define HALF vec2( 1.2, 0.85 )
  #define CEILING 5.2

  /** Cosine and sine of the studio's angle. The lights turn with the camera, as around a turntable. */
  uniform vec2 uRig;
  uniform float uPower;
  #if ABOVE > 0
    /** Slabs overhead: corner cut, underside, top side, how much light they stop. */
    uniform vec4 uAbove[ ABOVE ];
  #endif

  const vec3 WHITE = vec3( 1.0, 0.985, 0.965 );
  const vec3 COOL = vec3( 0.80, 0.89, 1.0 );
  const vec3 KEY = vec3( -0.505, 0.785, 0.359 );
  const vec3 RIM = vec3( 0.770, 0.330, -0.546 );

  vec3 toRig( vec3 v ) { return vec3( uRig.x * v.x - uRig.y * v.z, v.y, uRig.y * v.x + uRig.x * v.z ); }
  vec3 fromRig( vec3 v ) { return vec3( uRig.x * v.x + uRig.y * v.z, v.y, uRig.x * v.z - uRig.y * v.x ); }

  /** Share of a soft spot of size h that lies past an edge d away. */
  float past( float d, float h ) { return 0.5 + 0.5 * d / sqrt( d * d + h * h + 1e-7 ); }
  float band( float x, float half_, float h ) { return past( half_ - x, h ) + past( half_ + x, h ) - 1.0; }

  /** How much of a soft spot falls on a slab. near and far are its size at the underside and top side. */
  float onSlab( vec2 p, float cut, float near, float far ) {
    vec4 d = vec4( HALF - p, HALF + p );
    vec4 h = mix( vec4( far ), vec4( near ), step( 0.0, d ) );
    vec4 s = 0.5 + 0.5 * d / sqrt( d * d + h * h + 1e-7 );
    float e = ( HALF.x + HALF.y - cut - p.x - p.y ) * 0.70711;
    return s.x * s.y * s.z * s.w * past( e, e < 0.0 ? far : near );
  }

  /** Light arriving at a matte point, per unit of colour. */
  vec3 received( vec3 p, vec3 n ) {
    vec3 key = fromRig( KEY );
    vec3 rim = fromRig( RIM );
    float open = 1.0;
    float lit = 1.0;
    #if ABOVE > 0
      for ( int i = 0; i < ABOVE; i ++ ) {
        vec4 slab = uAbove[ i ];
        float near = max( slab.y - p.y, 0.0 );
        float far = max( slab.z - p.y, 0.0 );
        open *= 1.0 - slab.w * onSlab( p.xz, slab.x, near, far );
        lit *= 1.0 - slab.w * onSlab( p.xz + key.xz / key.y * 0.5 * ( near + far ), slab.x, near * 0.3, far * 0.3 );
      }
    #endif
    float up = max( n.y, 0.0 );
    vec3 light = vec3( 0.44, 0.465, 0.51 ) * ( 0.5 + 0.5 * n.y ) * mix( 1.0, open, up );
    light += WHITE * 1.95 * max( dot( n, key ), 0.0 ) * lit;
    light += COOL * 0.62 * max( dot( n, rim ), 0.0 ) * mix( 1.0, open, up );
    return light * uPower;
  }

  /** What a ray sees: ceiling lines, a key softbox, two side panels and a faint horizon. */
  vec3 seen( vec3 p, vec3 r, float rough ) {
    float a = rough * rough;
    vec3 o = toRig( p );
    vec3 d = toRig( r );
    vec3 light = COOL * 0.055 * exp( -abs( d.y - 0.05 ) * 5.0 ) + vec3( 0.010, 0.011, 0.013 );

    float rise = max( d.y, 0.02 );
    float t = ( CEILING - o.y ) / rise;
    vec2 q = o.xz + d.xz * t;
    float s = t * ( 0.0022 + a );
    float lines = 0.0;
    for ( int i = 0; i < 4; i ++ ) lines += band( q.x - ( float( i ) * 2.5 - 3.95 ), 0.11, s );
    lines *= band( q.y + 17.0, 15.5, s );
    vec3 above = WHITE * 14.0 * lines * exp( -t * 0.05 );
    above += WHITE * 5.5 * band( q.x + 3.6, 1.5, s ) * band( q.y - 2.4, 1.5, s );
    light += above * smoothstep( 0.0, 0.09 + a, d.y + a * 0.4 );

    // Upright panels at both sides give every edge a clean highlight.
    float tx = ( sign( d.x ) * 5.5 - o.x ) / ( abs( d.x ) < 1e-3 ? 1e-3 : d.x );
    vec3 w = o + d * tx;
    float sx = tx * ( 0.004 + a );
    light += ( d.x > 0.0 ? COOL * 1.35 : WHITE * 0.95 ) * band( w.z + 1.0, 3.2, sx ) * band( w.y - 2.6, 1.7, sx );
    return light * uPower;
  }

  /** Reflections are hidden where another layer is in the way. Resins in contact share no surface at all. */
  float clear( vec3 p, vec3 r, float rough ) {
    float free = 1.0;
    #if ABOVE > 0
      float a = 0.01 + rough * rough;
      float rise = max( r.y, 0.04 );
      for ( int i = 0; i < ABOVE; i ++ ) {
        vec4 slab = uAbove[ i ];
        float near = max( slab.y - p.y, 0.0 ) / rise;
        float far = max( slab.z - p.y, 0.0 ) / rise;
        float stops = max( slab.w, 0.94 - 0.94 * smoothstep( 0.004, 0.09, slab.y - p.y ) ) * step( 0.0005, slab.z - slab.y );
        free *= 1.0 - stops * onSlab( p.xz + r.xz * 0.5 * ( near + far ), slab.x, near * a, far * a );
      }
    #endif
    return free;
  }

  float fresnel( float f0, float facing ) { return f0 + ( 1.0 - f0 ) * pow( 1.0 - facing, 5.0 ); }

  /** Distance from the outline of a slab, positive inside. */
  float inset( vec2 p, float cut ) {
    vec2 d = HALF - abs( p );
    return min( min( d.x, d.y ), ( HALF.x + HALF.y - cut - p.x - p.y ) * 0.70711 );
  }
`;

/** Fine noise below one tone step keeps long dark gradients free of bands. */
export const finish = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5 ) / 255.0;
`;
