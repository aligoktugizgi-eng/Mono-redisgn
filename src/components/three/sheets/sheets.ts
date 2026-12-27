import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  DataTexture,
  FloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NearestFilter,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  Vector4,
  WebGLRenderer,
} from "three";
import { ABOVE, BELOW, COLUMNS, ROWS, Sheet, WIDE } from "./sheet";

/** Corners of the net per point of a sheet. */
const FINE = 4;

/** Seen from this far away, in window heights. */
export const FAR = 2.2;
/** How far a sheet takes the one below along, as a share of its own way. */
export const DRAG = 0.07;
/** How dark a covered sheet gets. */
export const DIM = 0.55;

/** Samples the field as a smooth surface. Beyond the rim, the rim goes on. */
const spline = /* glsl */ `
  const ivec2 GRID = ivec2( ${COLUMNS}, ${ROWS} );
  const float BELOW = ${BELOW.toFixed(4)}, ABOVE = ${ABOVE.toFixed(4)}, WIDE = ${WIDE.toFixed(4)};
  vec4 bend( float t ) {
    float s = 1.0 - t;
    return vec4( s * s * s, 4.0 - 6.0 * t * t + 3.0 * t * t * t, 4.0 - 6.0 * s * s + 3.0 * s * s * s, t * t * t ) / 6.0;
  }
  vec4 lean( float t ) {
    float s = 1.0 - t;
    return 0.5 * vec4( - s * s, 3.0 * t * t - 4.0 * t, 1.0 + 2.0 * t - 3.0 * t * t, t * t );
  }
  vec4 point( sampler2D field, ivec2 at ) { return texelFetch( field, clamp( at, ivec2( 0 ), GRID - 1 ), 0 ); }
  /** The upper rim: moved sideways, its height in the window, and how far it stands out. */
  vec4 upperRim( sampler2D field, float x ) {
    float at = clamp( ( x - 0.5 ) / WIDE + 0.5, 0.0, 1.0 ) * float( GRID.x - 1 );
    int i = int( floor( at ) );
    vec4 w = bend( fract( at ) );
    return point( field, ivec2( i - 1, GRID.y - 1 ) ) * w.x + point( field, ivec2( i, GRID.y - 1 ) ) * w.y + point( field, ivec2( i + 1, GRID.y - 1 ) ) * w.z + point( field, ivec2( i + 2, GRID.y - 1 ) ) * w.w + vec4( 0.0, ABOVE, 0.0, 0.0 );
  }
`;

const vertexShader = /* glsl */ `
  ${spline}
  uniform sampler2D uField;
  uniform float uAspect;
  varying vec2 vRest;
  varying vec2 vSlope;
  varying float vStrain;
  varying float vOut;
  void main() {
    vec2 at = position.xy * vec2( GRID - 1 );
    ivec2 from = min( ivec2( floor( at ) ), GRID - 2 );
    vec2 t = at - vec2( from );
    vec4 wx = bend( t.x ), wy = bend( t.y ), dx = lean( t.x ), dy = lean( t.y );
    vec4 here = vec4( 0.0 );
    vec2 slope = vec2( 0.0 );
    for ( int i = 0; i < 4; i ++ ) {
      for ( int j = 0; j < 4; j ++ ) {
        vec4 p = point( uField, from + ivec2( i, j ) - 1 );
        here += p * wx[ i ] * wy[ j ];
        slope += p.z * vec2( dx[ i ] * wy[ j ], wx[ i ] * dy[ j ] );
      }
    }
    // From 0 to 1 over the window, and a little beyond.
    vRest = vec2( ( position.x - 0.5 ) * WIDE + 0.5, position.y * ( 1.0 + BELOW + ABOVE ) - BELOW );
    vSlope = slope * vec2( GRID - 1 ) / vec2( uAspect * WIDE, 1.0 + BELOW + ABOVE );
    vStrain = here.w;
    vOut = here.z;
    vec2 place = vec2( vRest.x * uAspect + here.x, vRest.y - 1.0 + here.y );
    vec2 screen = ( place / vec2( uAspect, 1.0 ) - 0.5 ) * 2.0;
    float w = 1.0 - here.z / ${FAR.toFixed(1)};
    gl_Position = vec4( screen, 0.0, w );
  }
`;

const fragmentShader = /* glsl */ `
  ${spline}
  uniform sampler2D uPicture;
  /** Share of the picture that the window shows, across and up. */
  uniform vec2 uCrop;
  uniform float uAspect;
  /** The sheet over this one, and how much of the window it covers. */
  uniform sampler2D uNext;
  uniform float uCovered;
  /** Size of the window in real pixels. */
  uniform vec2 uFrame;
  /** The light under the hand: its place, its reach and its strength. */
  uniform vec4 uLamp;
  /** Where the sheet is pulled across the window, and how strongly. */
  uniform vec2 uPull;
  varying vec2 vRest;
  varying vec2 vSlope;
  varying float vStrain;
  varying float vOut;

  const vec3 JET = vec3( 0.0196 );

  /** Folds that run from the pulled place into the rubber, as slopes. */
  vec2 folds() {
    vec2 from = vec2( ( vRest.x - uPull.x ) * uAspect, 1.0 + ABOVE - vRest.y + 0.03 );
    float far = length( from );
    float turn = atan( from.x, from.y );
    float wave_ = cos( turn * 10.0 + 1.5 * sin( turn * 3.0 + 0.7 ) ) + 0.4 * cos( turn * 19.0 + 1.7 * sin( turn * 4.0 + 2.1 ) );
    float deep = uPull.y * smoothstep( 0.02, 0.16, far ) * exp( - far / 0.38 );
    return vec2( from.y, from.x ) / far * wave_ * deep * 0.62;
  }

  void main() {
    vec2 window_ = gl_FragCoord.xy / uFrame;
    vec4 rim_ = upperRim( uNext, window_.x );
    vec2 slope = vSlope * 1.6 + ( uPull.y > 0.001 ? folds() : vec2( 0.0 ) );

    // The sheet above drags this one along a little. Beyond its rims, the picture is mirrored.
    vec2 at = vRest - vec2( 0.0, ${DRAG} * clamp( rim_.y, 0.0, 1.0 ) );
    at = 1.0 - abs( 1.0 - abs( at ) );
    vec2 look = ( at - 0.5 ) * uCrop + 0.5;
    vec3 colour = texture2D( uPicture, vec2( look.x, 1.0 - look.y ) ).rgb;

    // The same veil as in the page's own version, so the words stay easy to read.
    float up = clamp( vRest.y, 0.0, 1.0 );
    float veil = up < 0.42 ? mix( 1.0, 0.45, up / 0.42 ) : mix( 0.45, 0.25, ( up - 0.42 ) / 0.58 );
    vec2 lamp = ( window_ - uLamp.xy ) * vec2( uAspect, 1.0 ) / uLamp.z;
    float glow = uLamp.w * exp( - dot( lamp, lamp ) );
    colour /= 1.0 - 0.40 * glow;
    colour = mix( colour, JET, veil * ( 1.0 - 0.22 * glow ) );

    // A window of light over the sheet. It runs along every fold, and is not to be seen on a flat sheet.
    float bent = smoothstep( 0.0, 0.16, length( slope ) );
    vec3 n = normalize( vec3( - slope * 1.5, 1.0 ) );
    float faces = dot( n.xy, vec2( - 0.42, 0.91 ) );
    colour *= 1.0 + bent * clamp( faces * 1.5, -0.8, 0.9 );
    float high = faces - 0.30, low = faces + 0.34;
    // Full gloss in flight, a wet sheen on the ripples of a sheet that lies.
    float shine = mix( 0.11, 0.36, smoothstep( 0.04, 0.3, vStrain ) ) * ( 1.0 - 0.6 * uPull.y );
    float gloss = exp( - high * high / 0.011 ) * shine + exp( - low * low / 0.007 ) * 0.28 * shine;
    colour += vec3( 0.84, 0.91, 1.0 ) * gloss * bent;

    // Under strain, a fine measuring grid shows in the rubber. Flat again, it is gone.
    float strain = smoothstep( 0.06, 0.6, vStrain );
    if ( strain > 0.0 ) {
      vec2 cell = vRest * vec2( uAspect, 1.0 ) * 14.0;
      vec2 px = fwidth( cell );
      vec2 line = 1.0 - smoothstep( vec2( 0.4 ), vec2( 1.3 ), abs( fract( cell - 0.5 ) - 0.5 ) / max( px, 1e-4 ) );
      float mesh = max( line.x, line.y ) * smoothstep( 0.5, 0.1, max( px.x, px.y ) );
      colour += vec3( 0.62, 0.74, 0.92 ) * mesh * strain * ( 0.13 + 0.4 * gloss );
    }

    // The rim has a thickness, which catches the light.
    float inside = ( 1.0 + ABOVE - vRest.y ) / max( fwidth( vRest.y ), 1e-5 );
    float catches = 0.42 + 0.5 * clamp( faces + 0.2, 0.0, 1.0 );
    colour += vec3( 0.80, 0.88, 1.0 ) * ( ( 1.0 - smoothstep( 1.0, 2.8, inside ) ) * catches + exp( - inside / 26.0 ) * 0.05 );

    // Shadow of the sheet above, softer the higher it flies.
    if ( uCovered > 0.0 ) {
      float gap = max( window_.y - rim_.y, 0.0 );
      float soft = 0.010 + 0.05 * smoothstep( 0.0, 0.25, rim_.y ) + 0.4 * max( rim_.z, 0.0 );
      colour *= 1.0 - 0.82 * exp( - gap / soft ) * smoothstep( 0.0, 0.02, rim_.y );
      colour *= 1.0 - ${DIM} * uCovered;
    }
    gl_FragColor = vec4( colour, 1.0 );
  }
`;

interface Layer {
  sheet: Sheet;
  mesh: Mesh<BufferGeometry, ShaderMaterial>;
  field: DataTexture;
  picture: Texture;
}

/** Draws pictures on sheets of rubber, one over the other, into a canvas as large as the window. */
export class Sheets {
  readonly sheets: Sheet[];
  private readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new Camera();
  private readonly layers: Layer[];
  private readonly geometry = net();
  private gone = false;
  private readonly shared = {
    uAspect: { value: 1.4 },
    uFrame: { value: new Vector2(4, 4) },
    uLamp: { value: new Vector4(0.5, 0.5, 0.42, 0) },
  };

  constructor(canvas: HTMLCanvasElement, private readonly images: readonly HTMLImageElement[], private readonly widest: number) {
    this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, depth: false, stencil: false, powerPreference: "high-performance" });
    this.gl.setClearColor(0x050505, 1);
    this.layers = images.map((_, i) => {
      const sheet = new Sheet();
      sheet.set(false);
      const field = new DataTexture(sheet.field, COLUMNS, ROWS, RGBAFormat, FloatType);
      field.minFilter = field.magFilter = NearestFilter;
      field.needsUpdate = true;
      const picture = new Texture();
      picture.minFilter = LinearMipmapLinearFilter;
      picture.magFilter = LinearFilter;
      picture.anisotropy = 4;
      picture.flipY = false;
      const material = new ShaderMaterial({
        uniforms: {
          ...this.shared,
          uField: { value: field },
          uPicture: { value: picture },
          uCrop: { value: new Vector2(1, 1) },
          uNext: { value: null },
          uCovered: { value: 0 },
          uPull: { value: new Vector2(0.5, 0) },
        },
        vertexShader,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
      });
      const mesh = new Mesh(this.geometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = i;
      this.scene.add(mesh);
      return { sheet, mesh, field, picture };
    });
    this.layers.forEach(({ mesh }, i) => (mesh.material.uniforms.uNext!.value = this.layers[i + 1]?.field ?? this.layers[i]!.field));
    this.sheets = this.layers.map(({ sheet }) => sheet);
  }

  /** Hands a picture to the graphics card, unpacked beside the page's own work. Again, once the browser has picked another size of it. */
  async load(i: number) {
    const image = this.images[i]!;
    const smaller = image.naturalWidth > this.widest ? { resizeWidth: this.widest, resizeQuality: "high" as const } : undefined;
    // Safari hands out an empty bitmap of a picture it has not unpacked yet.
    await image.decode().catch(() => undefined);
    const unpacked = await createImageBitmap(image, smaller).catch(() => image);
    if (this.gone) return;
    const { picture } = this.layers[i]!;
    picture.dispose();
    picture.image = unpacked;
    picture.needsUpdate = true;
    this.gl.initTexture(picture);
    this.crop();
  }

  /** Builds the shaders without making the page wait. */
  compile() {
    return this.gl.compileAsync(this.scene, this.camera);
  }

  resize(width: number, height: number, ratio: number) {
    this.gl.setPixelRatio(ratio);
    this.gl.setSize(width, height, false);
    this.shared.uAspect.value = width / height;
    this.gl.getDrawingBufferSize(this.shared.uFrame.value);
    for (const { sheet } of this.layers) sheet.aspect = width / height;
    this.crop();
  }

  /** Fills the window as `object-fit: cover` does. */
  private crop() {
    const { value: window_ } = this.shared.uAspect;
    this.layers.forEach(({ mesh }, i) => {
      const { naturalWidth, naturalHeight } = this.images[i]!;
      const picture = naturalWidth / naturalHeight || 1.5;
      mesh.material.uniforms.uCrop!.value.set(Math.min(1, window_ / picture), Math.min(1, picture / window_));
    });
  }

  /** The light under the mouse, from 0 to 1 across the window and up. */
  lamp(x: number, y: number, power: number) {
    this.shared.uLamp.value.set(x, y, 0.42, power);
  }

  advance(seconds: number) {
    let moves = false;
    for (const { sheet } of this.layers) moves = sheet.advance(seconds) || moves;
    return moves;
  }

  draw() {
    const { layers, gl, scene, camera } = this;
    for (const { field } of layers) field.needsUpdate = true;
    // Whatever lies under a sheet that is in place does not have to be drawn.
    const top = layers.findLastIndex(({ sheet }) => sheet.covers);
    layers.forEach(({ sheet, mesh }, i) => {
      const { uCovered, uPull } = mesh.material.uniforms;
      mesh.visible = i >= top && (sheet.on || sheet.busy || sheet.tension > 0);
      uCovered!.value = Math.min(Math.max(layers[i + 1]?.sheet.edge(0.5) ?? 0, 0), 1);
      uPull!.value.set(sheet.hand, sheet.folds);
    });
    gl.render(scene, camera);
  }

  dispose() {
    this.gone = true;
    for (const { mesh, field, picture } of this.layers) {
      mesh.material.dispose();
      field.dispose();
      picture.dispose();
    }
    this.geometry.dispose();
    this.gl.dispose();
  }
}

/** A flat net from 0 to 1. */
function net() {
  const [nx, ny] = [(COLUMNS - 1) * FINE, (ROWS - 1) * FINE];
  const at = new Float32Array((nx + 1) * (ny + 1) * 3);
  const index: number[] = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const n = j * (nx + 1) + i;
      at.set([i / nx, j / ny, 0], n * 3);
      if (i < nx && j < ny) index.push(n, n + 1, n + nx + 1, n + 1, n + nx + 2, n + nx + 1);
    }
  }
  return new BufferGeometry().setAttribute("position", new BufferAttribute(at, 3)).setIndex(index);
}

