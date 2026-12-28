import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoColorSpace,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector4,
  WebGLRenderer,
} from "three";
import { hand, unpack } from "../settle";
import type { Column, Hall } from "./halls";

/** Thickness of a slab, and from the top of one slab to the next, in window heights. A storey is as high as the window. */
export const SLAB = 0.14;
export const PITCH = 1 + SLAB;
/** Rows of lamps in a hall. */
const ROWS = 6;
/** Columns a hall can have, at most. */
const COLUMNS = 2;

const common = /* glsl */ `
  uniform vec2 uFrame;
  const vec3 JET = vec3( 0.00152 );
  vec3 shown( vec3 c ) { return mix( 1.055 * pow( c, vec3( 0.41667 ) ) - 0.055, c * 12.92, step( c, vec3( 0.0031308 ) ) ); }
  /** Hides the steps between dark tones. */
  vec3 dithered( vec3 c ) { return c + ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5 ) / 255.0; }
`;

const hallVertex = /* glsl */ `
  attribute float foot;
  uniform vec2 uCrop;
  uniform vec2 uSpan;
  varying float vFoot;
  void main() {
    // Every point keeps its place across the window, so only heights have to be worked out.
    vFoot = ( foot - 0.5 ) / uCrop.y + 0.5;
    gl_Position = vec4( ( position.x - 0.5 ) / uCrop.x * 2.0, mix( uSpan.x, uSpan.y, position.y ), 0.0, 1.0 );
  }
`;

/**
 * A photograph, seen from the height the window has reached. Heights run down from the top of the window, in window
 * heights. At home, where the storey fills the window, this is the photograph as it is.
 *
 * On the way, the edge of the floor moves with the page. A floor seen from another height is the same picture, drawn
 * out or pushed together towards the horizon. What stands on it keeps its shape and moves by as much as its foot.
 */
const hallFragment = /* glsl */ `
  ${common}
  uniform sampler2D uPhoto;
  uniform sampler2D uWaves;
  uniform vec2 uCrop;
  uniform float uHorizon;
  /** Distance from the horizon to the foot of whatever stands farthest away. */
  uniform float uFar;
  /** Columns in front of the rest, measured in the photograph: their sides, then the box around their foot. */
  uniform vec4 uSides[ ${COLUMNS} ];
  uniform vec4 uFeet[ ${COLUMNS} ];
  /** Lower edge of the slab above, and the front edge of the floor. */
  uniform vec2 uOpening;
  /** How far the lamps have come on, from 0 to 1. */
  uniform float uLamps;
  /** Exposure of the photograph. */
  uniform float uLight;
  /** 1 where words start on the left, -1 on the right. */
  uniform float uSide;
  varying float vFoot;

  vec4 grad;

  vec3 photo( vec2 at ) {
    return textureGrad( uPhoto, ( at - 0.5 ) * uCrop + 0.5, grad.xy, grad.zw ).rgb * uLight;
  }

  /** A touch sharper than the file. */
  vec3 crisp( vec2 at ) {
    vec3 sharp = photo( at );
    vec4 fine = grad;
    grad = vec4( uCrop.x / uFrame.y * 2.2, 0.0, 0.0, uCrop.y / uFrame.y * 2.2 );
    vec3 soft = photo( at );
    grad = fine;
    return max( sharp + ( sharp - soft ) * 0.25, sharp * 0.5 );
  }

  /** As a floor that is not quite a mirror shows it. */
  vec3 blurred( vec2 at, vec2 blur ) {
    vec4 fine = grad;
    grad *= max( 1.0, blur.y * uFrame.y * 0.5 );
    vec3 sum = photo( at );
    for ( int i = 0; i < 11; i ++ ) {
      float turn = ( float( i ) + 1.0 ) * 2.39996323;
      sum += photo( at + vec2( cos( turn ), sin( turn ) ) * blur * sqrt( ( float( i ) + 1.0 ) / 11.0 ) );
    }
    grad = fine;
    return sum / 12.0;
  }

  /** Lamps come on row by row, from the far wall towards us. near runs from 0 at the far wall to 1 at the edge of the floor. */
  float lamps( float near ) {
    if ( uLamps >= 1.0 ) return 1.0;
    float lit = 0.0, all = 0.0;
    for ( int i = 0; i < ${ROWS}; i ++ ) {
      float reach = ( near - float( i ) / ${(ROWS - 1).toFixed(1)} ) / 0.14;
      float share = exp( - reach * reach );
      float since = uLamps * ${(ROWS + 0.9).toFixed(1)} - float( i );
      lit += share * smoothstep( 0.0, 0.55, since );
      all += share;
    }
    return lit / all;
  }
  /** How near something is that stands, or lies, this far below the horizon at home. */
  float nearness( float below ) { return clamp( log( max( below, uFar ) / uFar ) / log( ( 1.0 - uHorizon ) / uFar ), 0.0, 1.0 ); }
  vec3 night( float light ) { return mix( vec3( 0.105, 0.128, 0.170 ), vec3( 1.0 ), light ); }

  /** Light on what stands in the hall, at a height it has at home. */
  vec3 lit( float y, float foot ) {
    // Ceilings hang several times higher over the camera than it stands over the floor.
    return night( lamps( nearness( max( foot, ( uHorizon - y ) / 3.6 ) ) ) );
  }

  /** How much a polished floor mirrors, seen this far below the horizon. */
  float mirrors( float below ) {
    float steep = below / sqrt( 0.72 + below * below );
    return 0.04 + 0.96 * pow( 1.0 - steep, 5.0 );
  }

  void main() {
    float px = 1.0 / uFrame.y;
    float aspect = uFrame.x * px;
    vec2 at = vec2( gl_FragCoord.x / uFrame.x, 1.0 - gl_FragCoord.y * px );
    float foot = vFoot - uHorizon;
    // Height of the eye over this floor, as a share of its height at home.
    float eye = ( uOpening.y - uHorizon ) / ( 1.0 - uHorizon );
    grad = vec4( uCrop.x / uFrame.x, 0.0, 0.0, uCrop.y * px );

    // From another height, a column slides past what is behind it.
    float behindIt = ( at.y - foot * ( eye - 1.0 ) - 0.5 ) * uCrop.y + 0.5;
    for ( int i = 0; i < ${COLUMNS}; i ++ ) {
      vec4 box = uFeet[ i ];
      float own = ( box.w - 0.5 ) / uCrop.y + 0.5 - uHorizon;
      vec2 here = ( vec2( at.x, at.y - own * ( eye - 1.0 ) ) - 0.5 ) * uCrop + 0.5;
      vec2 sides = here.y < box.z ? mix( uSides[ i ].xz, uSides[ i ].yw, max( here.y / box.z, 0.0 ) ) : box.xy;
      if ( here.x > sides.x && here.x < sides.y ) foot = own;
      // What the wider foot hides in the photograph is drawn out from right beside it.
      else if ( here.x > box.x && here.x < box.y && behindIt > box.z ) at.x += ( here.x < sides.x ? box.x - 0.001 - here.x : box.y + 0.001 - here.x ) / uCrop.x;
    }
    float stands = uHorizon + foot * eye;

    vec3 colour;
    float lift = foot * ( eye - 1.0 );
    if ( at.y < stands || eye < 0.002 ) {
      colour = crisp( vec2( at.x, at.y - lift ) ) * lit( at.y - lift, foot );
    } else {
      float below = ( at.y - uHorizon ) / eye;
      grad.w /= clamp( eye, 0.02, 1.0 );
      colour = crisp( vec2( at.x, uHorizon + below ) );
      grad.w = uCrop.y * px;
      colour *= night( lamps( nearness( below ) ) );
      // Seen flatter than the camera saw it, the floor mirrors more.
      float was = mirrors( below );
      float more = clamp( ( mirrors( below * eye ) - was ) / ( 1.0 - was ), 0.0, 1.0 ) * 0.86;
      if ( more > 0.004 ) {
        float away = at.y - stands;
        // The faint swell of the seal, which evens out with distance.
        float deep = 0.30 / max( below, 0.01 );
        vec2 wave = textureLod( uWaves, vec2( at.x * aspect * 1.4, deep ), max( log2( 512.0 * px * deep / max( below * eye, 0.004 ) ), 0.0 ) ).rg - 0.5;
        vec2 to = vec2( at.x + wave.x * away * 0.10, stands - away * ( 1.0 + wave.y * 0.5 ) - lift );
        float soft = away * 0.10 + 0.0015;
        vec3 image = blurred( to, vec2( soft * 0.35 / aspect, soft ) ) * lit( to.y, foot );
        colour = mix( colour, image, more );
      }
    }

    // The slab above throws its shadow into the hall.
    float under = at.y - uOpening.x;
    colour *= 1.0 - 0.75 * exp( - under / 0.05 ) * smoothstep( 0.0, 0.05, uOpening.x + 0.05 );
    // Its underside, as deep as a beam.
    float beam = ( uHorizon - uOpening.x ) * 0.17;
    if ( beam > 0.0 ) {
      float into = under / beam;
      vec3 concrete = vec3( 0.017, 0.018, 0.021 ) * ( 0.10 + 0.90 * into * into ) * night( lamps( 0.6 ) );
      colour = mix( concrete, colour, clamp( ( under - beam ) / px + 0.5, 0.0, 1.0 ) );
    }

    // Darker behind the words, which move with the edge of the floor.
    float over = uOpening.y - at.y;
    float wide = smoothstep( 0.9, 1.3, aspect );
    float across = ( at.x - 0.5 ) * uSide + 0.5;
    float behind = mix( 0.80 * ( 1.0 - smoothstep( 0.34, 0.74, over ) ), 0.72 * ( 1.0 - smoothstep( 0.20, 0.52, over ) ) * mix( 1.0, 0.55, smoothstep( 0.35, 0.95, across ) ), wide );
    colour *= 1.0 - behind;

    gl_FragColor = vec4( dithered( shown( min( colour + JET * 0.6, 1.0 ) ) ), 1.0 );
  }
`;

const slabVertex = /* glsl */ `
  uniform vec2 uSpan;
  void main() { gl_Position = vec4( position.x * 2.0 - 1.0, mix( uSpan.x, uSpan.y, position.y ), 0.0, 1.0 ); }
`;

/** The cut through a slab. It lies in the plane of the page. A long lamp stands still in front of it, so light and gloss glide over it as it passes. */
const slabFragment = /* glsl */ `
  ${common}
  uniform sampler2D uCut;
  uniform sampler2D uRelief;
  uniform float uTop;
  uniform float uSlab;
  /** Light in the hall that stands on it. */
  uniform float uLamps;
  uniform float uSide;

  void main() {
    float px = 1.0 / uFrame.y;
    float y = 1.0 - gl_FragCoord.y * px;
    float x = ( gl_FragCoord.x - 0.5 * uFrame.x ) * px;
    float at = y - uTop;
    float down = at / ${SLAB.toFixed(3)};
    vec2 uv = vec2( x / ${(SLAB * 9.6).toFixed(4)} + uSlab * 0.381, down );
    vec3 stone = texture2D( uCut, uv ).rgb;
    vec3 relief = texture2D( uRelief, uv ).rgb;
    vec3 n = normalize( vec3( relief.r * 2.0 - 1.0, 1.0 - relief.g * 2.0, 0.8 ) );

    // Seen from the middle of the window, 1.35 window heights away. y runs down.
    vec3 to = normalize( vec3( - x, 0.5 - y, 1.35 ) );
    // Close to the cut, so that every stone and every hollow shows.
    float reach = x * uSide + 0.24;
    vec3 lamp = vec3( - reach * 0.55 * uSide, 0.36 - y, 0.26 );
    float far = length( lamp );
    vec3 l = lamp / far;
    float falls = 0.115 / ( 0.075 + far * far ) * ( 0.10 + 0.90 * exp( - pow( reach / 0.72, 2.0 ) ) );
    float rough = mix( relief.b * relief.b, 0.04, smoothstep( 0.115, 0.10, down ) );
    vec3 h = normalize( l + to );
    float nh = max( dot( n, h ), 0.0 );
    float gloss = rough * rough / pow( nh * nh * ( rough * rough - 1.0 ) + 1.0, 2.0 );
    vec3 colour = pow( stone, vec3( 1.22 ) ) * ( max( dot( n, l ), 0.0 ) * falls * 1.05 + 0.010 + 0.020 * uLamps * smoothstep( 0.55, 0.0, down ) );
    colour += vec3( 0.93, 0.97, 1.0 ) * min( gloss, 6.0 ) * falls * 0.028;

    // Clear seal on top of the wearing layer. Its rounded edge gathers the light of the hall.
    float thin = max( 0.0011, 0.9 * px );
    colour *= 1.0 - 0.62 * smoothstep( 0.036, 0.028, down );
    colour += vec3( 0.10, 0.13, 0.18 ) * exp( - pow( ( down - 0.034 ) / 0.007, 2.0 ) ) * falls * 0.5;
    float brim = exp( - pow( ( at - thin * 1.3 ) / thin, 2.0 ) );
    float along = 0.24 + 0.76 * exp( - pow( ( x * uSide + 0.30 - ( y - 0.5 ) * 0.7 ) / 0.50, 2.0 ) );
    colour += vec3( 0.86, 0.93, 1.0 ) * brim * along * ( 0.10 + 0.62 * uLamps );
    // The lower edge turns away from the lamp.
    colour *= 1.0 - 0.80 * smoothstep( 0.955, 1.0, down );

    float inside = clamp( at / px + 0.5, 0.0, 1.0 ) * clamp( ( ${SLAB.toFixed(3)} - at ) / px + 0.5, 0.0, 1.0 );
    gl_FragColor = vec4( dithered( shown( min( colour, 1.0 ) ) ), 1.0 ) * inside;
  }
`;

interface Storey {
  mesh: Mesh<BufferGeometry, ShaderMaterial>;
  photo: Texture;
  hall: Hall;
}

/**
 * Draws a building that is cut open and seen from a lift: halls as wide as the window, and between them the slabs they
 * stand on, sawn through. The cut lies in the plane of the page and moves with it, and the halls follow in perspective.
 */
export class Storeys {
  readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new Camera();
  private readonly storeys: Storey[];
  private readonly slabs: Mesh<BufferGeometry, ShaderMaterial>[];
  private readonly cut = smooth(new Texture());
  private readonly relief = smooth(new Texture());
  private readonly waves = smooth(new Texture());
  private readonly shared = { uFrame: { value: new Vector2(4, 4) }, uSide: { value: 1 } };
  private gone = false;
  private readonly wanted = () => !this.gone;

  constructor(canvas: HTMLCanvasElement, private readonly images: readonly HTMLImageElement[], halls: readonly Hall[], private readonly widest: number, side: 1 | -1) {
    this.gl = new WebGLRenderer({ canvas, antialias: false, alpha: true, depth: false, stencil: false, powerPreference: "high-performance" });
    this.gl.setClearColor(0, 0);
    this.shared.uSide.value = side;
    this.cut.wrapS = this.relief.wrapS = this.waves.wrapS = this.waves.wrapT = RepeatWrapping;
    this.cut.colorSpace = SRGBColorSpace;
    const plain = { transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false } as const;
    this.storeys = halls.map((hall, i) => {
      const photo = smooth(new Texture());
      photo.colorSpace = SRGBColorSpace;
      photo.flipY = false;
      photo.anisotropy = 8;
      const columns = Array.from({ length: COLUMNS }, (_, k) => hall.columns?.[k] ?? { sides: [[0, 0], [0, 0]], foot: [0, 0, 0, 0] } satisfies Column);
      const material = new ShaderMaterial({
        ...plain,
        transparent: false,
        uniforms: {
          ...this.shared,
          uPhoto: { value: photo },
          uWaves: { value: this.waves },
          uCrop: { value: new Vector2(1, 1) },
          uSpan: { value: new Vector2(1, -1) },
          uOpening: { value: new Vector2(0, 1) },
          uHorizon: { value: hall.horizon },
          uFar: { value: 0.02 },
          uSides: { value: columns.map(({ sides }) => new Vector4(...sides.flat())) },
          uFeet: { value: columns.map(({ foot }) => new Vector4(...foot)) },
          uLight: { value: hall.light },
          uLamps: { value: 0 },
        },
        vertexShader: hallVertex,
        fragmentShader: hallFragment,
      });
      const mesh = new Mesh(strip(hall.foot), material);
      mesh.frustumCulled = false;
      mesh.renderOrder = i;
      this.scene.add(mesh);
      return { mesh, photo, hall };
    });
    const plane = strip([[0, 0], [1, 0]]);
    this.slabs = Array.from({ length: halls.length + 1 }, (_, i) => {
      const material = new ShaderMaterial({
        ...plain,
        uniforms: {
          ...this.shared,
          uCut: { value: this.cut },
          uRelief: { value: this.relief },
          uSpan: { value: new Vector2(1, -1) },
          uTop: { value: 0 },
          uSlab: { value: i },
          uLamps: { value: 0 },
        },
        vertexShader: slabVertex,
        fragmentShader: slabFragment,
      });
      const mesh = new Mesh(plane, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = 10 + i;
      this.scene.add(mesh);
      return mesh;
    });
  }

  /** Fetches the surfaces of the slabs. */
  async dress(cut: string, relief: string, waves: string) {
    await Promise.all(
      ([[this.cut, cut], [this.relief, relief], [this.waves, waves]] as const).map(async ([texture, src]) => {
        const { image } = await unpack(src);
        if (this.gone) return;
        texture.image = image;
        texture.flipY = false;
        texture.needsUpdate = true;
        await hand(this.gl, texture, this.wanted);
      }),
    );
  }

  /** Hands a photograph to the graphics card, unpacked beside the page's own work. Again, once the browser has picked another size of it. */
  async load(i: number) {
    const image = this.images[i]!;
    const smaller = image.naturalWidth > this.widest ? { resizeWidth: this.widest, resizeQuality: "high" as const } : undefined;
    // If it cannot be fetched a second time, the one on the page will do.
    const unpacked = await unpack(image.currentSrc, false, smaller).catch(async () => new Texture(await createImageBitmap(image, smaller)));
    if (this.gone) return unpacked.dispose();
    const storey = this.storeys[i]!;
    const photo = storey.photo.clone();
    photo.source = unpacked.source;
    photo.needsUpdate = true;
    await hand(this.gl, photo, this.wanted);
    if (this.gone) return photo.dispose();
    // The last one stays in the window until the new one is there.
    storey.photo.dispose();
    storey.photo = storey.mesh.material.uniforms.uPhoto!.value = photo;
    this.crop();
  }

  /** Builds the shaders without making the page wait. */
  compile() {
    return this.gl.compileAsync(this.scene, this.camera);
  }

  resize(width: number, height: number, ratio: number) {
    this.gl.setPixelRatio(ratio);
    this.gl.setSize(width, height, false);
    this.gl.getDrawingBufferSize(this.shared.uFrame.value);
    this.crop();
  }

  /** At home, each photograph fills the window as `object-fit: cover` does. */
  private crop() {
    const { x, y } = this.shared.uFrame.value;
    this.storeys.forEach(({ mesh, hall }, i) => {
      const { naturalWidth, naturalHeight } = this.images[i]!;
      const shape = naturalWidth / naturalHeight || 1.777;
      const { uCrop, uHorizon, uFar } = mesh.material.uniforms;
      const down = Math.min(1, shape / (x / y));
      uCrop!.value.set(Math.min(1, x / y / shape), down);
      uHorizon!.value = (hall.horizon - 0.5) / down + 0.5;
      uFar!.value = Math.min(...hall.foot.map(([, foot]) => foot - hall.horizon)) / down;
    });
  }

  /** `top` is where the building begins, measured down from the top of the window in window heights. `lamps` has the light of each hall, from 0 to 1. */
  draw(top: number, lamps: readonly number[]) {
    const px = 1 / this.shared.uFrame.value.y;
    const place = (mesh: Mesh<BufferGeometry, ShaderMaterial>, from: number, to: number) => {
      mesh.visible = to > 0 && from < 1;
      mesh.material.uniforms.uSpan!.value.set(1 - 2 * (from - px), 1 - 2 * (to + px));
    };
    this.storeys.forEach(({ mesh }, i) => {
      const from = top + i * PITCH + SLAB;
      place(mesh, from, from + 1);
      const { uOpening, uLamps } = mesh.material.uniforms;
      uOpening!.value.set(from, from + 1);
      uLamps!.value = lamps[i] ?? 1;
    });
    this.slabs.forEach((mesh, i) => {
      const from = top + i * PITCH;
      place(mesh, from, from + SLAB);
      mesh.material.uniforms.uTop!.value = from;
      mesh.material.uniforms.uLamps!.value = lamps[i - 1] ?? 0.4;
    });
    this.gl.render(this.scene, this.camera);
  }

  dispose() {
    this.gone = true;
    for (const { mesh, photo } of this.storeys) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      photo.dispose();
    }
    this.slabs[0]!.geometry.dispose();
    for (const { material } of this.slabs) material.dispose();
    for (const texture of [this.cut, this.relief, this.waves]) texture.dispose();
    this.gl.dispose();
  }
}

/** A band across the window with a corner wherever the line on the floor bends. */
function strip(foot: Hall["foot"]) {
  const index: number[] = [];
  for (let i = 0; i < foot.length - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  return new BufferGeometry()
    .setAttribute("position", new BufferAttribute(new Float32Array(foot.flatMap(([x]) => [x, 0, 0, x, 1, 0])), 3))
    .setAttribute("foot", new BufferAttribute(new Float32Array(foot.flatMap(([, y]) => [y, y])), 1))
    .setIndex(index);
}

function smooth(texture: Texture) {
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.colorSpace = NoColorSpace;
  return texture;
}
