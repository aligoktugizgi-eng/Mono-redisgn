import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Points,
  ShaderMaterial,
  Vector2,
  Vector4,
  type IUniform,
  type PerspectiveCamera,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from "three";
import type { Optics } from "../lens";
import type { Shared } from "./materials";

/** The air around the model that holds dust: width, height, depth in metres. */
const AIR = "vec3( 5.2, 2.9, 5.2 )";

/**
 * Fine dust in the light of the studio. It is drawn after the lens, straight onto the picture, because
 * every grain is blurred by its own distance and not by what lies behind it. Grains behind the model
 * are found in the depth picture of the scene and left out.
 */
export class Dust {
  private readonly points: Points<BufferGeometry, ShaderMaterial>;

  constructor(shared: Shared, count: number) {
    const geometry = new BufferGeometry();
    const random = (size: number) => new Float32BufferAttribute(Float32Array.from({ length: count * size }, Math.random), size);
    geometry.setAttribute("position", random(3));
    geometry.setAttribute("seed", random(4));
    const uniforms: Record<string, IUniform> = {
      uRig: shared.uRig,
      uPower: shared.uPower,
      uTubes: shared.uTubes,
      uDepth: { value: null },
      uTime: { value: 0 },
      uShow: { value: 0 },
      /** Near and far plane, focus distance, blur far behind it in pixels. */
      uOptics: { value: new Vector4() },
      /** Pixels per metre at one metre, and the largest disc. */
      uScale: { value: new Vector2() },
    };
    const material = new ShaderMaterial({
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
        #include <packing>
        attribute vec4 seed;
        uniform sampler2D uDepth;
        uniform vec2 uRig;
        uniform vec4 uTubes;
        uniform vec4 uOptics;
        uniform vec2 uScale;
        uniform float uTime;
        uniform float uPower;
        uniform float uShow;
        varying float vLight;
        varying float vSoft;
        void main() {
          vec3 rise = vec3( 0.010, 0.006, 0.010 ) * ( seed.xyz - vec3( 0.5, 0.3, 0.5 ) ) * uTime;
          vec3 sway = 0.012 * sin( uTime * ( 0.16 + seed.yzx * 0.22 ) + seed.zxy * 6.283 );
          vec3 at = fract( position + rise + sway );
          vec3 edge = smoothstep( vec3( 0.0 ), vec3( 0.14 ), at ) * smoothstep( vec3( 1.0 ), vec3( 0.86 ), at );
          vec3 world = ( at - vec3( 0.5, 0.0, 0.5 ) ) * ${AIR};
          vec4 view = viewMatrix * vec4( world, 1.0 );
          gl_Position = projectionMatrix * view;
          float far = - view.z;
          vec2 on = gl_Position.xy / gl_Position.w * 0.5 + 0.5;
          float wall = - perspectiveDepthToViewZ( texture2D( uDepth, on ).r, uOptics.x, uOptics.y );
          // Grains right in front of the camera would be large, flat discs.
          float free = smoothstep( 0.0, 0.12, wall - far ) * smoothstep( 0.35, 0.75, far / uOptics.z );

          float grain = ( 0.0022 + 0.0048 * seed.w * seed.w * seed.w ) * uScale.x / far;
          float disc = 2.0 * abs( uOptics.w * ( far - uOptics.z ) / far );
          float size = min( grain + disc, uScale.y );
          gl_PointSize = max( size, 1.5 );
          vSoft = clamp( 1.6 / max( size, 1.5 ), 0.10, 1.0 );

          // The four long lights hang in the hall as curtains. Dust shines where it drifts through one.
          float x = uRig.x * world.x - uRig.y * world.z;
          vec4 off = x - vec4( -1.95, -0.65, 0.65, 1.95 );
          float curtain = dot( exp( - off * off * 7.0 ), uTubes );
          float twinkle = 0.7 + 0.3 * sin( uTime * ( 0.5 + seed.x ) + seed.y * 6.283 );
          // A wide disc spreads the same light, but the eye forgives a little extra.
          float spread = pow( max( grain, 0.8 ) / max( size, 1.0 ), 1.12 );
          vLight = min( 1.5 * edge.x * edge.y * edge.z * free * spread * twinkle * ( 0.22 + 0.78 * curtain ), 0.38 ) * uPower * uShow;
          if ( vLight < 0.002 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
        }`,
      fragmentShader: /* glsl */ `
        varying float vLight;
        varying float vSoft;
        void main() {
          float r = length( gl_PointCoord - 0.5 ) * 2.0;
          // Discs are a touch brighter along their rim, as behind a real lens.
          float disc = ( 1.0 - smoothstep( 1.0 - max( vSoft, 0.12 ), 1.0, r ) ) * ( 0.82 + 0.3 * r * r );
          gl_FragColor = vec4( vec3( 0.80, 0.87, 1.0 ) * vLight * disc, 1.0 );
        }`,
    });
    this.points = new Points(geometry, material);
    this.points.frustumCulled = false;
  }

  /** Adds the dust to the finished picture. `show` fades it, `side` is the lens's square in real pixels. */
  render(gl: WebGLRenderer, camera: PerspectiveCamera, optics: Optics, depth: Texture | null, side: number, seconds: number, show: number) {
    if (show < 0.01 || !depth) return;
    const { uniforms } = this.points.material;
    uniforms.uDepth!.value = depth;
    uniforms.uTime!.value = seconds;
    uniforms.uShow!.value = show;
    uniforms.uOptics!.value.set(camera.near, camera.far, optics.distance, optics.aperture * side * 0.5);
    uniforms.uScale!.value.set(side / (2 * Math.tan((camera.fov * Math.PI) / 360)), side * 0.06);
    const clears = gl.autoClear;
    gl.autoClear = false;
    gl.setRenderTarget(null);
    gl.render(this.points as unknown as Scene, camera);
    gl.autoClear = clears;
  }

  compile(gl: WebGLRenderer, camera: PerspectiveCamera) {
    gl.setRenderTarget(null);
    return gl.compileAsync(this.points, camera);
  }

  dispose() {
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}
