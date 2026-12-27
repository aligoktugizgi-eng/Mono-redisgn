import { Color, DoubleSide, MeshBasicMaterial, ShaderMaterial, Vector2, Vector3, Vector4, type Texture } from "three";
import "../tone";

/**
 * Jet black with a trace of navy: most of the colour goes, the light stays. assets/hero/grade.py does
 * the same to the still pictures, so keep the two numbers equal. The mirror image is left as it is,
 * because the floor grades its own result.
 */
const grade = /* glsl */ `
  #include <tonemapping_fragment>
  #if defined( TONE_MAPPING )
    gl_FragColor.rgb = mix( vec3( dot( gl_FragColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), gl_FragColor.rgb, 0.35 );
  #endif`;

/** Lamps and the lit doorway. */
export function createLampMaterial(color: Color) {
  const material = new MeshBasicMaterial({ color });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <tonemapping_fragment>", grade);
  };
  return material;
}

/** The levelling laser: a thin vertical plane of light across the aisle. */
const laser = /* glsl */ `
  uniform float uLaserZ;
  uniform float uLaser;
  vec3 laserLight( vec3 world ) {
    float z = world.z;
    // Surfaces parallel to the laser plane are never crossed by it.
    vec3 normal = normalize( cross( dFdx( world ), dFdy( world ) ) );
    float facing = 1.0 - smoothstep( 0.6, 0.95, abs( normal.z ) );
    float d = abs( z - uLaserZ );
    float w = max( fwidth( z ) * 1.1, 0.006 );
    return vec3( 0.30, 0.38, 0.50 ) * uLaser * facing * ( exp( -d * d / ( w * w ) ) * 3.0 + exp( -d * 7.0 ) * 0.05 );
  }`;

export interface LaserUniforms {
  uLaserZ: { value: number };
  uLaser: { value: number };
}

/** Light is baked into the vertices, so the racking costs one unlit draw call. */
export function createBakedMaterial(shared: LaserUniforms) {
  return new ShaderMaterial({
    side: DoubleSide,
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
      varying vec3 vWorld;
      ${laser}
      void main() {
        // Blender bakes no view flatter than 0.2. Far down the aisle the racks are seen flatter still, and shine.
        vec3 normal = normalize( cross( dFdx( vWorld ), dFdy( vWorld ) ) );
        float facing = abs( dot( normal, normalize( cameraPosition - vWorld ) ) );
        float sheen = max( pow( 1.0 - facing, 5.0 ) - 0.33, 0.0 ) * ( 0.01 - vWorld.z * 0.0008 ) * step( 0.7, abs( normal.x ) );
        // Stored as sqrt( light / 8 ) to keep precision in the dark tones.
        vec3 light = vLight * vLight * 8.0 + vec3( 0.72, 1.05, 1.4 ) * sheen;
        gl_FragColor = vec4( light + laserLight( vWorld ) * 0.6, 1.0 );
        ${grade}
        #include <colorspace_fragment>
      }`,
  });
}

/** The lights of the aisle, in metres, as in assets/hero/scene.py. */
export const lamps = { count: 12, first: 1.2, gap: 5.6, height: 13.6, width: 0.3, length: 4.2, color: new Color(0.62, 0.82, 1), power: 95 };
export const door = { distance: 72.8, height: 4.2, width: 1.7, color: new Color(0.45, 0.72, 1), power: 2.2 };

/**
 * Polished resin. The lamps and the door are far brighter than the rest, so their reflections are
 * solved exactly: how many of the floor's micro facets face just the right way to show each light.
 * The racks around them come from a mirror image, softened a little.
 */
export function createFloorMaterial(shared: LaserUniforms, mirror: Texture, taps: number) {
  const radiance = ({ color, power }: { color: Color; power: number }) => ({ value: color.clone().multiplyScalar(power) });
  return new ShaderMaterial({
    defines: { TAPS: taps, LAMPS: lamps.count },
    uniforms: {
      ...shared,
      uMirror: { value: mirror },
      uResolution: { value: new Vector2(1, 1) },
      uHorizon: { value: 0.5 },
      uBase: { value: new Color(0.0021, 0.0042, 0.0085) },
      /** Distance of the first lamp, step to the next, height, half width. */
      uLamps: { value: new Vector4(lamps.first, lamps.gap, lamps.height, lamps.width / 2) },
      /** Half the length of a lamp. */
      uReach: { value: lamps.length / 2 },
      uLampLight: radiance(lamps),
      /** Distance, height, half width. */
      uDoor: { value: new Vector3(door.distance, door.height, door.width / 2) },
      uDoorLight: radiance(door),
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4( position, 1.0 );
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMirror;
      uniform vec2 uResolution;
      uniform float uHorizon;
      uniform vec3 uBase;
      uniform vec4 uLamps;
      uniform float uReach;
      uniform vec3 uLampLight;
      uniform vec3 uDoor;
      uniform vec3 uDoorLight;
      varying vec3 vWorld;
      ${laser}

      float hash( vec2 p ) {
        p = fract( p * vec2( 123.34, 456.21 ) );
        p += dot( p, p + 45.32 );
        return fract( p.x * p.y );
      }
      // Interleaved gradient noise: spreads sampling steps evenly between pixels.
      float dither( vec2 p ) {
        return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) );
      }
      float noise( vec2 p ) {
        vec2 i = floor( p );
        vec2 f = fract( p );
        f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), f.x ),
                    mix( hash( i + vec2( 0, 1 ) ), hash( i + vec2( 1, 1 ) ), f.x ), f.y );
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

      /** A light as the facets show it. Near and far are its ends, left and right its sides where a mirror shows it best. */
      float shown( vec2 near, vec2 far, vec2 left, vec2 right, vec3 eye, float a ) {
        float steep = eye.z / eye.y;
        float slice = sqrt( a * a + left.y * left.y );
        float share = abs( along( far.y, a, steep ) - along( near.y, a, steep ) ) * abs( across( right.x, slice ) - across( left.x, slice ) );
        vec3 facet = normalize( vec3( 0.5 * ( left.x + right.x ), 1.0, left.y ) );
        return share * schlick( max( dot( eye, facet ), 0.0 ) );
      }

      void main() {
        vec3 view = cameraPosition - vWorld;
        vec3 eye = normalize( view );

        // Resin is never perfectly even: gloss drifts over a metre or so. Too far away to see, it would only flicker.
        float gloss = noise( vWorld.xz * 1.3 ) * 0.65 + noise( vWorld.xz * 4.1 ) * 0.35;
        float rough = 0.155 * ( 1.0 + ( gloss - 0.5 ) * 0.22 * smoothstep( 16.0, 5.0, length( view ) ) );
        float a = rough * rough;

        // Where a perfect mirror would show the ceiling and the end wall, measured from here.
        float ceiling = - view.z * uLamps.z / view.y;
        float wall = - uDoor.x - vWorld.z;
        float level = - wall * view.y / view.z;
        vec2 side = vec2( - 1.0, 1.0 );

        float light = 0.0;
        for ( int i = 0; i < LAMPS; i ++ ) {
          float z = - uLamps.x - float( i ) * uLamps.y - vWorld.z;
          float best = clamp( ceiling, z - uReach, z + uReach );
          vec2 x = side * uLamps.w - vWorld.x;
          light += shown(
            tilt( vec3( - vWorld.x, uLamps.z, z + uReach ), eye ),
            tilt( vec3( - vWorld.x, uLamps.z, z - uReach ), eye ),
            tilt( vec3( x.x, uLamps.z, best ), eye ),
            tilt( vec3( x.y, uLamps.z, best ), eye ), eye, a );
        }
        float best = clamp( level, 0.0, uDoor.y );
        vec2 x = side * uDoor.z - vWorld.x;
        float portal = shown(
          tilt( vec3( - vWorld.x, 0.0, wall ), eye ),
          tilt( vec3( - vWorld.x, uDoor.y, wall ), eye ),
          tilt( vec3( x.x, best, wall ), eye ),
          tilt( vec3( x.y, best, wall ), eye ), eye, a );
        // Seen very flat, facets hide behind each other.
        float open = 2.0 / ( 1.0 + sqrt( 1.0 + a * a * ( 1.0 / ( eye.y * eye.y ) - 1.0 ) ) );

        // The racks, from the mirror image.
        vec2 uv = gl_FragCoord.xy / uResolution;
        float spread = 0.05 + a * 1.2;
        float lod = log2( max( spread * float( textureSize( uMirror, 0 ).y ) / float( TAPS ), 1.0 ) );
        vec3 sum = vec3( 0.0 );
        float total = 0.0;
        // A per-pixel offset hides the steps between samples.
        float jitter = dither( gl_FragCoord.xy ) - 0.5;
        for ( int i = 0; i < TAPS; i ++ ) {
          float t = ( ( float( i ) + 0.5 + jitter ) / float( TAPS ) ) * 2.0 - 1.0;
          float weight = ( 1.0 - t * t ) * ( 1.0 - t * t );
          sum += textureLod( uMirror, vec2( uv.x, min( uv.y + t * spread, uHorizon ) ), lod ).rgb * weight;
          total += weight;
        }

        vec3 color = uBase + sum / total * schlick( eye.y ) + ( uLampLight * light + uDoorLight * portal ) * open + laserLight( vWorld );
        gl_FragColor = vec4( color, 1.0 );
        ${grade}
        #include <colorspace_fragment>
      }`,
  });
}
