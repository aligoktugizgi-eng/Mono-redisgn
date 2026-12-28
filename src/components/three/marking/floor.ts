import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoColorSpace,
  RedFormat,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  Vector4,
  WebGLRenderer,
} from "three";
import { trowel } from "../floor/materials";
import { hand, unpack } from "../settle";

const vertexShader = /* glsl */ `
  uniform vec2 uSize;
  /** Down and to the right from the upper left corner, in pixels of the page. */
  varying vec2 vAt;
  void main() {
    vAt = vec2( position.x + 1.0, 1.0 - position.y ) * 0.5 * uSize;
    gl_Position = vec4( position.xy, 0.0, 1.0 );
  }
`;

/**
 * A floor straight from above, with words painted on it, and one long lamp that hangs close over it from side to side.
 *
 * What the lamp has not reached lies in the dim light of the hall. Behind it, the lamps under the roof are on.
 */
const fragmentShader = /* glsl */ `
  uniform sampler2D uSurface;
  uniform sampler2D uGrain;
  uniform sampler2D uResin;
  uniform sampler2D uWords;
  uniform vec2 uSize;
  /** Where the picture of the words lies: left, top, width and height. */
  uniform vec4 uBox;
  /** Pixels of the page to a metre of floor. */
  uniform float uMetre;
  /** How far down the lamp is. */
  uniform float uLamp;
  /** From here on across, there are no words. */
  uniform float uFree;
  /** 1 where words start on the left, -1 on the right. */
  uniform float uSide;
  /** Brightness of the page around it. */
  uniform float uPage;
  /** How far the floor takes to come out of the dark at its upper edge, and to go back at the lower one. */
  uniform vec2 uEdge;
  /** 1 while the lamp is on. */
  uniform float uOn;
  varying vec2 vAt;

  const float LEAN = 0.6;
  /** Height of the lamp over the floor and half its width, in metres. */
  const float HIGH = 0.13;
  const float WIDE = 0.006;
  const float TILE = 1.5;
  const float GRAIN = 0.1875;
  const float STONE = 0.012;
  const float CORE = 0.05;
  const float HAZE = 0.21;
  const float WAVES = 0.02;
  const float SCRATCH = 1.0;
  const float FINE = 0.30;
  const float TROWEL = 0.045;
  const float CORE_ON = 0.05;
  const float CORE_FREE = 0.62;
  const float HAZE_ON = 0.035;
  const float HAZE_FREE = 0.13;

  ${trowel}

  vec3 shown( vec3 c ) { return mix( 1.055 * pow( c, vec3( 0.41667 ) ) - 0.055, c * 12.92, step( c, vec3( 0.0031308 ) ) ); }
  float noise( vec2 at ) { return fract( 52.9829189 * fract( dot( at, vec2( 0.06711056, 0.00583715 ) ) ) ); }

  /** Reflection of a long lamp, 1 where it is brightest. What tips the surface along the lamp makes no difference, there is more lamp. */
  float streak( float leans, float away, float a ) {
    // Towards the nearest part of the lamp's width.
    away = sign( away ) * max( abs( away ) - WIDE, 0.0 );
    vec2 between = normalize( normalize( vec2( away, HIGH ) ) + vec2( 0.0, 1.0 ) );
    float cosine = dot( normalize( vec2( leans, 1.0 ) ), between );
    float a2 = a * a;
    float d = cosine * cosine * ( a2 - 1.0 ) + 1.0;
    return a2 * a2 / ( d * d );
  }

  void main() {
    vec2 floorAt = vAt / uMetre;
    vec3 surface = texture2D( uSurface, floorAt / TILE + vec2( 0.13, 0.37 ) ).rgb;
    vec3 grain = texture2D( uGrain, floorAt / GRAIN ).rgb;
    vec2 scratches = ( surface.rb - 0.5 ) * LEAN * vec2( 1.0, -1.0 );
    vec2 fine = ( grain.rb - 0.5 ) * LEAN * vec2( 1.0, -1.0 );
    float wear = ( surface.g - 0.4 ) * 2.0;
    vec3 waves = texture2D( uResin, floorAt * 0.9 + 0.17 ).rgb - 0.5;
    vec3 marks = mix( trowelled( floorAt, vec2( 0.8, 0.6 ), 0.13 ), trowelled( floorAt, vec2( -0.5, 0.866 ), 0.41 ), smoothstep( -0.08, 0.08, waves.b ) );

    vec2 over = ( vAt - uBox.xy ) / uBox.zw;
    float paint = texture2D( uWords, over ).r;
    // Paint does not hold in the deepest scratches.
    paint *= 1.0 - smoothstep( 0.5, 0.95, wear ) * 0.7;

    float away = ( uLamp - vAt.y ) / uMetre;
    float far2 = away * away + HIGH * HIGH;
    vec3 normal = normalize( vec3( ( scratches + fine * 0.5 ) * mix( 1.0, 0.7, paint ), 1.0 ) );
    float slant = max( dot( normal, vec3( 0.0, away, HIGH ) / sqrt( far2 ) ), 0.0 );
    float near = HIGH * HIGH / far2;

    // Over the words the lamp is dim enough for them to be read under it. Beside them it shines in full.
    float across = uSide > 0.0 ? vAt.x : uSize.x - vAt.x;
    float free = smoothstep( uFree - 0.1 * uMetre, uFree + 0.4 * uMetre, across );
    float lamp = mix( 0.55, 1.0, free ) * uOn;

    float behind = smoothstep( -0.03, 0.22, away );
    vec3 hallFrom = normalize( vec3( -0.5 * uSide, -0.55, 0.62 ) );
    float hall = mix( 0.14, 0.96, behind ) * mix( 1.0, dot( normal, hallFrom ) / hallFrom.z, 0.8 );

    float stone = STONE * ( 1.0 - wear * 0.9 );
    float white = 0.82 * ( 1.0 - wear * 0.10 );
    float body = mix( stone, white, paint );
    float light = hall + lamp * near * slant * 1.4;

    vec2 slow = waves.rg * WAVES + marks.xy * TROWEL;
    float core = streak( slow.y + scratches.y * SCRATCH * 0.4, away, CORE * ( 1.0 + wear * 0.8 + marks.z * 0.5 ) ) * ( 1.0 - clamp( wear, 0.0, 1.0 ) * 0.7 );
    float haze = streak( slow.y + scratches.y * SCRATCH + fine.y * FINE, away, HAZE ) * ( 1.0 + wear * 0.8 + marks.z * 0.7 ) * near;
    float shine = ( core * mix( CORE_ON, CORE_FREE, free ) + haze * mix( HAZE_ON, HAZE_FREE, free ) ) * uOn;
    float matt = streak( normal.y, away, 0.42 ) * near * 0.05 * uOn;
    vec3 c = body * light * vec3( 1.0, 0.995, 0.985 ) + mix( shine, matt, paint ) * vec3( 0.97, 0.985, 1.0 );

    // Rolls off softly towards white.
    c = mix( c, 0.7 + 0.3 * ( 1.0 - exp( -( c - 0.7 ) / 0.3 ) ), step( 0.7, c ) );

    float fade = smoothstep( 0.0, uEdge.x, vAt.y ) * smoothstep( 0.0, uEdge.y, uSize.y - vAt.y );
    // The words have to be lit sooner than the floor around them.
    fade *= mix( fade, 1.0, paint );
    c = c * fade + uPage;
    gl_FragColor = vec4( shown( c ) + ( noise( gl_FragCoord.xy ) - 0.5 ) / 255.0 * min( fade * 8.0, 1.0 ), 1.0 );
  }
`;

/** Draws the floor and the lamp. Knows nothing of the page. */
export class Floor {
  readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new Camera();
  private readonly quad = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  private readonly uniforms = {
    uSurface: { value: null as Texture | null },
    uGrain: { value: null as Texture | null },
    uResin: { value: null as Texture | null },
    uWords: { value: null as CanvasTexture | null },
    uSize: { value: new Vector2(1, 1) },
    uBox: { value: new Vector4(0, 0, 1, 1) },
    uMetre: { value: 900 },
    uLamp: { value: 0 },
    uFree: { value: 0 },
    uSide: { value: 1 },
    uPage: { value: 0.00152 },
    uEdge: { value: new Vector2(200, 200) },
    uOn: { value: 1 },
  };
  readonly material = new ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.uniforms, depthTest: false, depthWrite: false });
  private gone = false;

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
    this.gl.autoClear = false;
    const triangle = new Mesh(this.quad, this.material);
    triangle.frustumCulled = false;
    this.scene.add(triangle);
  }

  readonly wanted = () => !this.gone;

  compile() {
    return this.gl.compileAsync(this.scene, this.camera);
  }

  /** Fetches the surface and hands it to the graphics card. */
  async lay(files: { surface: string; grain: string; resin: string }) {
    const { uSurface, uGrain, uResin } = this.uniforms;
    const textures = await Promise.all([files.surface, files.grain, files.resin].map((file) => unpack(file)));
    if (this.gone) return;
    for (const texture of textures) {
      texture.colorSpace = NoColorSpace;
      texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.minFilter = LinearMipmapLinearFilter;
      texture.magFilter = LinearFilter;
      texture.anisotropy = 1;
      texture.needsUpdate = true;
      await hand(this.gl, texture, this.wanted);
    }
    [uSurface.value, uGrain.value, uResin.value] = textures as [Texture, Texture, Texture];
  }

  /** Paints words on the floor: white on black, for this part of it. */
  paint(words: HTMLCanvasElement, box: { left: number; top: number; width: number; height: number }) {
    const { uWords, uBox } = this.uniforms;
    uWords.value?.dispose();
    const texture = new CanvasTexture(words);
    texture.format = RedFormat;
    texture.colorSpace = NoColorSpace;
    texture.flipY = false;
    texture.generateMipmaps = false;
    texture.minFilter = texture.magFilter = LinearFilter;
    uWords.value = texture;
    uBox.value.set(box.left, box.top, box.width, box.height);
  }

  /** `free` is where the words end, seen from where they begin. `page` is the brightness of the page around it. */
  arrange(values: { metre: number; free: number; side: number; page: number; edge: [number, number] }) {
    const { uMetre, uFree, uSide, uPage, uEdge } = this.uniforms;
    uMetre.value = values.metre;
    uFree.value = values.free;
    uSide.value = values.side;
    uPage.value = values.page;
    uEdge.value.set(...values.edge);
  }

  resize(width: number, height: number, ratio: number) {
    this.uniforms.uSize.value.set(width, height);
    this.gl.setPixelRatio(ratio);
    this.gl.setSize(width, height, false);
  }

  /** With the lamp this far down, and as bright as `on` says. */
  draw(lamp: number, on = 1) {
    this.uniforms.uLamp.value = lamp;
    this.uniforms.uOn.value = on;
    this.gl.render(this.scene, this.camera);
  }

  dispose() {
    this.gone = true;
    const { uSurface, uGrain, uResin, uWords } = this.uniforms;
    for (const { value } of [uSurface, uGrain, uResin, uWords]) value?.dispose();
    this.quad.dispose();
    this.material.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}
