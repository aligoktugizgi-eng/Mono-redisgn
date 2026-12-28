/**
 * The photo studio around the floor model, solved exactly in the shader.
 *
 * Real floors look real because long ceiling lights stretch across them. Each light here is a
 * rectangle in space: a surface finds where its reflection lands and how far the finish blurs it.
 * Layers shade and mirror each other the same way, so shadows soften with height and never show
 * pixels. There is no environment map, no shadow map and no extra pass, which keeps phones fast.
 *
 * Positions, sizes and strengths are those of the path-traced picture in assets/floor/reference.py.
 */
/** Brightness of the picture of the hall. Define it in a shader that has this picture, as `uHall`. */
export const HALL = "2.2";

/** How a layer spreads over the slab while it is poured. Used by surfaces, their shadows and the falling quartz. */
export const course = /* glsl */ `
  /** Pours run along this line, towards the cut corner. */
  #define COURSE vec2( 0.75, 0.6614 )
  /** 1 for resin, which spreads in tongues. 0 for machines, which work in straight lines. */
  uniform float uWild;

  /** Metres behind the front of a pour. Below 0 it has not arrived yet. */
  float behind( vec2 p, float front ) {
    float q = p.x * COURSE.y - p.y * COURSE.x;
    return front - dot( p, COURSE ) - uWild * ( 0.11 * sin( q * 2.7 + 0.6 ) + 0.05 * sin( q * 6.3 + 2.2 ) + 0.014 * sin( q * 15.0 ) );
  }

  /** Which way the front moves at a point. */
  vec2 heading( vec2 p ) {
    float q = p.x * COURSE.y - p.y * COURSE.x;
    float lean = uWild * ( 0.297 * cos( q * 2.7 + 0.6 ) + 0.315 * cos( q * 6.3 + 2.2 ) + 0.21 * cos( q * 15.0 ) );
    return normalize( COURSE + vec2( COURSE.y, -COURSE.x ) * lean );
  }
`;

export const studio = /* glsl */ `
  #define HALF vec2( 1.2, 0.85 )

  /** Cosine and sine of the studio's angle. The lights turn with the camera, as around a turntable. */
  uniform vec2 uRig;
  /** Strength of the lamps, and of each long light. */
  uniform float uPower;
  /** Added to the level a texture is read at. Below 0 while many exposures add up to one picture, which then holds more than any single one. */
  uniform float uFine;
  vec4 read( sampler2D map, vec2 at ) { return texture( map, at, uFine ); }
  uniform vec4 uTubes;
  /** A small lamp that follows the visitor's hand: where it is held, as the rig sees it, and its strength. */
  uniform vec4 uHand;
  #if ABOVE > 0
    /** Slabs overhead: corner cut, underside, top side, how much light they stop. */
    uniform vec4 uAbove[ ABOVE ];
    /** What their cut edges look like in a mirror. Then how far their pour has come, over 8 once it is done. */
    uniform vec4 uBrink[ ABOVE ];
  #endif

  const vec3 WHITE = vec3( 1.0, 0.985, 0.965 );
  const vec3 COOL = vec3( 0.80, 0.89, 1.0 );

  // Soft key from the front left, cool light from behind on the right, a small lamp for the broken corner.
  #ifdef RAKED
    // Lower and more from the side, so that it rakes across the top of the slab and leaves its sides darker.
    const vec3 KEY_AT = vec3( -4.6, 4.8, 0.6 );
    const vec3 KEY_TO = vec3( 0.7272, -0.6798, -0.0949 );
    const float KEY = 66.0, RIM = 27.0, KICK = 6.0;
  #else
    const vec3 KEY_AT = vec3( -3.6, 5.6, 2.2 );
    const vec3 KEY_TO = vec3( 0.4604, -0.8372, -0.2930 );
    const float KEY = 62.0, RIM = 23.0, KICK = 5.0;
  #endif
  const vec3 RIM_AT = vec3( 5.6, 2.4, -3.0 );
  const vec3 RIM_TO = vec3( -0.8805, -0.1761, 0.4402 );
  const vec3 KICK_AT = vec3( 3.6, 0.9, 5.2 );
  const vec3 KICK_TO = vec3( -0.4818, -0.0175, -0.8761 );
  /** The long lights of a hall: first one, spacing, height, half width. They run away from the camera. */
  const vec4 LINES = vec4( -4.9, 3.1, 5.4, 0.11 );
  /** Each is a bright tube in a white tray, made of lengths with a joint between them: half width of the tube, length, half a joint. */
  const vec3 LAMP = vec3( 0.036, 1.5, 0.045 );

  vec3 toRig( vec3 v ) { return vec3( uRig.x * v.x - uRig.y * v.z, v.y, uRig.y * v.x + uRig.x * v.z ); }
  vec3 fromRig( vec3 v ) { return vec3( uRig.x * v.x + uRig.y * v.z, v.y, uRig.x * v.z - uRig.y * v.x ); }

  /** Share of a soft spot of size h that lies past an edge d away. Exactly how a rough finish spreads a line. */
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

  /** Distance from the outline of a slab, positive inside. */
  float inset( vec2 p, float cut ) {
    vec2 d = HALF - abs( p );
    return min( min( d.x, d.y ), ( HALF.x + HALF.y - cut - p.x - p.y ) * 0.70711 );
  }

  /** Share of a pour that has arrived, seen with a blur. */
  float arrived( vec2 p, float front, float blur ) { return front > 8.0 ? 1.0 : smoothstep( - blur, blur, behind( p, front ) ); }

  /** Light from a lamp, by angle and distance. Close things get more, as in any real studio. */
  float lamp( vec3 l, vec3 n, vec3 to ) {
    float d = dot( l, l );
    l *= inversesqrt( d );
    return max( dot( n, l ), 0.0 ) * max( - dot( l, to ), 0.0 ) / d;
  }

  /** The pool of light under the hand. */
  vec3 byHand( vec3 o, vec3 n ) {
    if ( uHand.w == 0.0 ) return vec3( 0.0 );
    vec3 l = uHand.xyz - o;
    float d = dot( l, l );
    return WHITE * uHand.w * max( dot( n, l ) * inversesqrt( d ), 0.0 ) / ( 0.12 + d );
  }

  /** Light arriving at an open matte point, per unit of colour. */
  vec3 lit( vec3 p, vec3 n ) {
    vec3 o = toRig( p );
    vec3 m = toRig( n );
    vec3 light = WHITE * ( KEY * lamp( KEY_AT - o, m, KEY_TO ) + KICK * lamp( KICK_AT - o, m, KICK_TO ) + 0.2 * max( n.y, 0.0 ) );
    return ( light + COOL * ( RIM * lamp( RIM_AT - o, m, RIM_TO ) + 0.03 ) ) * uPower + byHand( o, m );
  }

  /** The same below other layers, with their shadows. */
  vec3 received( vec3 p, vec3 n ) {
    vec3 o = toRig( p );
    vec3 m = toRig( n );
    vec3 toKey = KEY_AT - o;
    vec3 toRim = RIM_AT - o;
    float sky = 1.0;
    float key = 1.0;
    float rim = 1.0;
    #if ABOVE > 0
      vec2 alongKey = fromRig( toKey ).xz / max( toKey.y, 0.2 );
      vec2 alongRim = fromRig( toRim ).xz / max( toRim.y, 0.2 );
      vec2 alongSky = fromRig( vec3( 0.0, 1.0, -0.9 ) ).xz;
      for ( int i = 0; i < ABOVE; i ++ ) {
        vec4 slab = uAbove[ i ];
        float near = max( slab.y - p.y, 0.0 );
        float far = max( slab.z - p.y, 0.0 );
        float mid = 0.5 * ( near + far );
        float stops = slab.w * arrived( p.xz, uBrink[ i ].w, 0.05 );
        vec2 q = p.xz + alongKey * mid;
        key *= 1.0 - stops * onSlab( q, slab.x, near * 0.13, far * 0.13 );
        if ( slab.w < 0.5 ) {
          // The rounded rim of a clear slab gathers light and lays it down as a line beside its shadow.
          float e = inset( q, slab.x ) / ( 0.018 + mid * 0.075 );
          key *= 1.0 + 2.2 * stops * exp( - e * e );
        }
        rim *= 1.0 - stops * onSlab( p.xz + alongRim * mid, slab.x, near * 0.5, far * 0.5 );
        sky *= 1.0 - stops * onSlab( p.xz + alongSky * mid, slab.x, near * 0.8, far * 0.8 );
      }
    #endif
    // A slab overhead only hides what is above. Walls keep part of the sky.
    sky = mix( 0.5 + 0.5 * sky, sky, max( n.y, 0.0 ) );
    vec3 light = WHITE * KEY * lamp( toKey, m, KEY_TO ) * key;
    light += COOL * RIM * lamp( toRim, m, RIM_TO ) * rim;
    light += WHITE * KICK * lamp( KICK_AT - o, m, KICK_TO );
    light += WHITE * 0.25 * clamp( ( dot( m, vec3( 0.0, 0.707, -0.707 ) ) + 0.25 ) * 1.05, 0.0, 1.0 ) * sky;
    light += COOL * 0.035 * ( 0.6 + 0.4 * n.y ) * sky;
    return light * uPower + byHand( o, m ) * mix( 0.3, 1.0, sky );
  }

  /** A square lamp in a mirror. */
  float glint( vec3 o, vec3 d, vec3 at, vec3 to, vec2 half_, float a ) {
    float t = dot( at - o, to ) / dot( d, to );
    vec3 q = o + d * t - at;
    vec3 side = normalize( vec3( to.z, 0.0, - to.x ) );
    float s = t * ( 0.003 + a );
    return t > 0.0 ? band( dot( q, side ), half_.x, s ) * band( dot( q, cross( to, side ) ), half_.y, s ) : 0.0;
  }

  #ifdef HALL
    /**
     * The hall itself: roof, trusses, racks and doors, path-traced once in assets/hall/hall.py. Its long lights are left out
     * there, because they are solved exactly below. Across 80 degrees, from 4 below the horizon to straight up, with more
     * rows near the horizon.
     */
    uniform sampler2D uHall;
    #ifndef VEIL
      /** Blurs the hall further than the finish does. For small round things, where racks and trusses shrink to specks. */
      #define VEIL 0.0
    #endif
    vec3 room( vec3 o, vec3 d, float a ) {
      // The picture was taken from one place. So look up where the ray ends, at the roof, the far wall or the racks, as seen from there.
      float t = min( min( ( 6.8 - o.y ) / max( d.y, 1e-3 ), ( 21.0 + o.z ) / max( - d.z, 1e-3 ) ), ( 9.0 - o.x * sign( d.x ) ) / max( abs( d.x ), 1e-3 ) );
      vec3 q = o + d * t - vec3( 0.0, 1.1, 0.0 );
      vec2 size = vec2( textureSize( uHall, 0 ) );
      float up = clamp( ( atan( q.y, length( q.xz ) ) + 0.0698 ) / 1.6406, 0.0, 1.0 );
      vec2 at = vec2( 0.5 + atan( q.x, - q.z ) / 1.3963, 1.5 - 0.5 * sqrt( 1.0 + 8.0 * up ) );
      float lod = log2( max( a * 1.5 * size.x, 1.0 ) );
      if ( lod < 1.5 ) return textureLod( uHall, at, lod ).rgb;
      // Four looks beside each other, or the coarse levels would show their squares.
      vec2 e = exp2( lod ) * 0.5 / size;
      return 0.25 * ( textureLod( uHall, at + e, lod ).rgb + textureLod( uHall, at - e, lod ).rgb + textureLod( uHall, at + vec2( e.x, - e.y ), lod ).rgb + textureLod( uHall, at + vec2( - e.x, e.y ), lod ).rgb );
    }
  #endif

  /** The hall in a mirror: its long lights and faint daylight at the far end. Flat tops see nothing else. */
  vec3 hall( vec3 p, vec3 r, float rough, float facing ) {
    float a = rough * rough;
    vec3 o = toRig( p );
    vec3 d = toRig( r );
    // What looks down sees the same hall once more in the polished floor, softer and weaker.
    float up = smoothstep( -0.03 - a, 0.03 + a, d.y );
    if ( d.y < 0.0 ) { o.y = - o.y; d.y = - d.y; }
    a += 0.05 * ( 1.0 - up );
    #ifdef HALL
      vec3 light = room( o, d, a + VEIL ) * HALL * dot( uTubes, vec4( 0.25 ) );
    #else
      // The far end, where daylight comes in through a row of dock doors.
      float end = ( 20.0 + o.z ) / max( - d.z, 1e-3 );
      float y = o.y + d.y * end;
      float soft = end * ( 0.004 + 2.0 * a );
      // On a dull finish, single doors and trusses melt into each other.
      bool clear_ = a < 0.045;
      float door = clear_ ? band( ( fract( ( o.x + d.x * end - LINES.x ) / LINES.y ) - 0.5 ) * LINES.y, 0.85, soft ) : 0.42;
      vec3 light = vec3( 0.0050, 0.0060, 0.0076 );
      light += COOL * ( 0.075 * ( 1.0 - smoothstep( -20.0 * a, 12.0 + 20.0 * a, y ) ) + 0.22 * door * past( 3.6 - y, soft ) ) * smoothstep( 0.0, 0.25, - d.z );
    #endif

    // Seen flat, a finish spreads light less sideways than along the line of sight.
    float t = ( LINES.z - o.y ) / max( d.y, 0.02 );
    vec2 q = o.xz + d.xz * t;
    float s = t * ( 0.0008 + 2.0 * a * max( facing, 0.12 ) );
    vec4 from = q.x - LINES.x - vec4( 0.0, 1.0, 2.0, 3.0 ) * LINES.y;
    vec4 left = LINES.w - from, right = LINES.w + from;
    float tray = 0.5 * dot( left / sqrt( left * left + s * s ) + right / sqrt( right * right + s * s ), uTubes );
    left = LAMP.x - from; right = LAMP.x + from;
    float tube = 0.5 * dot( left / sqrt( left * left + s * s ) + right / sqrt( right * right + s * s ), uTubes );
    float along = t * ( 0.004 + 2.0 * a );
    float inside = band( q.y + 16.0, 14.5, along );
    float joint = band( ( fract( q.y / LAMP.y ) - 0.5 ) * LAMP.y, LAMP.z, along );
    float lines = ( tray * ( 0.30 - 0.22 * joint ) + tube * 2.1 * ( 1.0 - joint ) ) * inside;
    #ifndef HALL
      // The lamps light the roof around them, and the trusses that carry it.
      if ( clear_ ) {
        float roof = dot( 1.0 / ( 1.0 + 1.6 * from * from ), uTubes ) * inside;
        float truss = band( ( fract( q.y / 2.6 ) - 0.5 ) * 2.6, 0.10, along ) * smoothstep( 1.6, 0.3, along );
        light += WHITE * roof * ( 0.010 + 0.075 * truss );
      }
    #endif
    return ( light * uPower + WHITE * 15.0 * lines ) * mix( 0.14, 1.0, up );
  }

  /** The three lamps in a mirror. Rounded edges, grains and steel catch them. */
  vec3 lamps( vec3 p, vec3 r, float rough ) {
    float a = 2.0 * rough * rough;
    vec3 o = toRig( p );
    vec3 d = toRig( r );
    vec3 light = WHITE * 34.0 * glint( o, d, KEY_AT, KEY_TO, vec2( 1.2 ), a );
    light += COOL * 14.0 * glint( o, d, RIM_AT, RIM_TO, vec2( 0.8, 1.6 ), a );
    light += WHITE * 9.0 * glint( o, d, KICK_AT, KICK_TO, vec2( 0.6 ), a );
    return light * uPower;
  }

  vec3 seen( vec3 p, vec3 r, float rough, float facing ) { return hall( p, r, rough, facing ) + lamps( p, r, rough ); }

  /** What layers overhead do to a reflection. x: share that stays free. yzw: light from their cut edges. */
  vec4 between( vec3 p, vec3 r, float rough ) {
    float free = 1.0;
    vec3 brink = vec3( 0.0 );
    #if ABOVE > 0
      float a = 0.004 + rough * rough;
      float rise = max( r.y, 0.04 );
      for ( int i = 0; i < ABOVE; i ++ ) {
        vec4 slab = uAbove[ i ];
        float near = max( slab.y - p.y, 0.0 ) / rise;
        float far = max( slab.z - p.y, 0.0 ) / rise;
        float exists = step( 0.0005, slab.z - slab.y );
        // Resins in contact share no surface at all.
        float apart = smoothstep( 0.004, 0.09, slab.y - p.y );
        float front = uBrink[ i ].w;
        float under = onSlab( p.xz + r.xz * near, slab.x, near * a, near * a ) * arrived( p.xz + r.xz * near, front, 0.01 );
        float over = onSlab( p.xz + r.xz * far, slab.x, far * a, far * a ) * arrived( p.xz + r.xz * far, front, 0.01 );
        float wall = abs( under - over ) * exists * apart;
        brink = mix( brink, uBrink[ i ].rgb, wall );
        // Underside and edge share what they hide between them, so nothing shines through where one turns into the other.
        free *= max( 1.0 - max( slab.w, 0.94 - 0.94 * apart ) * exists * min( under, over ) - wall, 0.0 );
      }
    #endif
    return vec4( free, brink * uPower );
  }

  float fresnel( float f0, float facing ) { return f0 + ( 1.0 - f0 ) * pow( 1.0 - facing, 5.0 ); }
`;
