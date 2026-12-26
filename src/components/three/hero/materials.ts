import { Color, DoubleSide, MeshBasicMaterial, ShaderMaterial, Vector2, type Texture } from "three";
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
        // Stored as sqrt( light / 8 ) to keep precision in the dark tones.
        gl_FragColor = vec4( vLight * vLight * 8.0 + laserLight( vWorld ) * 0.6, 1.0 );
        ${grade}
        #include <colorspace_fragment>
      }`,
  });
}

/** Polished resin: a blurred mirror whose streaks lengthen towards the viewer. */
export function createFloorMaterial(shared: LaserUniforms, mirror: Texture, haze: Texture, taps: number) {
  return new ShaderMaterial({
    defines: { TAPS: taps },
    uniforms: {
      ...shared,
      uMirror: { value: mirror },
      uHaze: { value: haze },
      uResolution: { value: new Vector2(1, 1) },
      uHorizon: { value: 0.5 },
      uBase: { value: new Color(0.0021, 0.0042, 0.0085) },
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
      uniform sampler2D uHaze;
      uniform vec2 uResolution;
      uniform float uHorizon;
      uniform vec3 uBase;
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

      void main() {
        vec2 uv = gl_FragCoord.xy / uResolution;
        vec3 toEye = normalize( cameraPosition - vWorld );
        float fresnel = 0.06 + 0.94 * pow( 1.0 - toEye.y, 5.0 );

        // Resin is never perfectly even: gloss drifts over a metre or so.
        float gloss = noise( vWorld.xz * 1.3 ) * 0.65 + noise( vWorld.xz * 4.1 ) * 0.35;
        float rough = mix( 0.75, 1.25, gloss );

        float below = clamp( uHorizon - uv.y, 0.0, 1.0 );
        float spread = ( 0.03 + below * 0.62 ) * rough;
        float lod = clamp( log2( 1.0 + below * 16.0 * rough ), 0.0, 3.0 );

        vec3 sum = vec3( 0.0 );
        float total = 0.0;
        // A per-pixel offset hides the steps between samples.
        float jitter = dither( gl_FragCoord.xy ) - 0.5;
        for ( int i = 0; i < TAPS; i ++ ) {
          float t = ( ( float( i ) + 0.5 + jitter ) / float( TAPS ) ) * 2.0 - 1.0;
          float weight = exp( -t * t * 2.8 );
          vec2 at = vec2( uv.x, uv.y + t * spread );
          sum += min( textureLod( uMirror, at, lod ).rgb, vec3( 24.0 ) ) * weight;
          total += weight;
        }

        // The wide, soft part of the highlight comes from the blurred copy.
        vec3 mirrored = mix( sum / total, texture2D( uHaze, uv ).rgb * vec3( 0.72, 0.92, 1.12 ), 0.6 );

        vec3 color = uBase + mirrored * fresnel + laserLight( vWorld );
        gl_FragColor = vec4( color, 1.0 );
        ${grade}
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * One direction of a soft blur over the mirror image. It widens towards the viewer,
 * as a reflection does on a floor with a slight texture. Run once per axis.
 */
export function createHazeMaterial() {
  return new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uSource: { value: null as Texture | null },
      uAxis: { value: new Vector2() },
      uHorizon: { value: 0.5 },
      uLod: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4( position.xy, 0.0, 1.0 );
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSource;
      uniform vec2 uAxis;
      uniform float uHorizon;
      uniform float uLod;
      varying vec2 vUv;
      void main() {
        float below = clamp( uHorizon - vUv.y, 0.0, 1.0 );
        vec2 reach = uAxis * ( 0.012 + below );
        vec3 sum = vec3( 0.0 );
        float total = 0.0;
        for ( int i = - 12; i <= 12; i ++ ) {
          float t = float( i ) / 12.0;
          float weight = exp( -t * t * 5.0 );
          sum += min( textureLod( uSource, vUv + reach * t, uLod ).rgb, vec3( 24.0 ) ) * weight;
          total += weight;
        }
        gl_FragColor = vec4( sum / total, 1.0 );
      }`,
  });
}
