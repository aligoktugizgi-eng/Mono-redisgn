import { build, cover, fetchLight, film, unpack } from "../stored-light";

/**
 * The cameras of assets/pour/scene.py, in widths of the picture: `lens` is the focal length, `shift` how far the horizon stands
 * above the middle, `ratio` height by width. `mirror` holds the last two of the mirrored picture. `eye` is in metres.
 */
const views = {
  wide: { lens: 31 / 36, shift: -0.055, ratio: 0.5, eye: 0.21, mirror: [0.27, 0.6] },
  tall: { lens: 42 / 36, shift: -0.16, ratio: 1.6, eye: 0.25, mirror: [0.7, 1.5] },
} as const;
export type Shape = keyof typeof views;

/** Where the coat begins, behind the far wall, and where its edge has left the picture, in metres from the eye. */
const ends = { wide: [60, 0.27], tall: [60, 0.16] } as const;
/** Columns for which the edge is worked out. */
const COLUMNS = 512;

const fragment = `#version 300 es
  precision highp float;
  uniform sampler2D uBare;
  uniform sampler2D uMirror;
  uniform sampler2D uLight;
  uniform sampler2D uWaves;
  /** For each column of the picture: how far away the edge of the coat is there, as a share beside uFront.x, and the way from it into the coat. */
  uniform sampler2D uEdge;
  uniform vec4 uLens;
  uniform vec2 uGlass;
  /** Distance of the edge in metres, how stirred up the coat is, and the height of a pixel in widths of the picture. */
  uniform vec3 uFront;
  in vec2 vAt;
  out vec4 colour;

  /** The coat at rest, the width of its rounded edge, and its tone. In metres. */
  const float TALL = 0.0075;
  const float NOSE = 0.0105;
  const vec3 TONE = vec3( 0.0350, 0.0390, 0.0470 );
  /** Rows of lamps above the eye, to the right of it, and their height over the floor. */
  const vec4 ROWS = vec4( -6.7, -1.9, 2.9, 7.7 );
  const float LAMPS = 7.1;

  ${unpack}
  ${film}

  /** Height of the coat, this far behind its edge: rounded, then a low rise where it piles up, then level. */
  float coat( float behind ) {
    float x = clamp( behind / NOSE, 0.0, 1.0 );
    float rise = ( behind - 2.3 * NOSE ) / ( 1.0 * NOSE );
    float dip = ( behind - 5.2 * NOSE ) / ( 2.1 * NOSE );
    return TALL * ( sqrt( x * ( 2.0 - x ) ) + 0.15 * exp( - rise * rise ) - 0.06 * exp( - dip * dip ) );
  }

  /** What a steep part of the edge mirrors: the roof straight above with its lamps, and the long light from the side. */
  vec3 above( vec3 r, float soft ) {
    float up = max( r.z, 0.05 );
    vec4 aside = ( r.x - 0.06 * r.y ) / up * LAMPS - ROWS;
    float wide = 0.10 + soft * LAMPS / up;
    vec4 lines = 0.5 * ( ( 0.1 - aside ) / sqrt( ( 0.1 - aside ) * ( 0.1 - aside ) + wide * wide ) + ( 0.1 + aside ) / sqrt( ( 0.1 + aside ) * ( 0.1 + aside ) + wide * wide ) );
    float side = max( dot( r, normalize( vec3( 0.84, 0.50, 0.10 ) ) ), 0.0 );
    return vec3( 0.006, 0.0066, 0.0078 ) + ( vec3( 7.5 ) * dot( lines, vec4( 1.0 ) ) + vec3( 0.95, 0.98, 1.0 ) * 2.2 * pow( side, 90.0 ) ) * smoothstep( 0.02, 0.2, r.z );
  }

  void main() {
    // What is stored is brightness alone. Exposed so that dry concrete looks pale beside the coat.
    vec3 bare = light( texture( uBare, vAt, -0.4 ).rrr ) * 1.4;
    vec2 place = texture( uLight, vAt ).rg;
    float lens = uLens.x, eye = uLens.w;
    vec3 look = vec3( ( vAt.x - 0.5 ) / lens, 1.0, ( ( 0.5 - vAt.y ) * uLens.z + uLens.y ) / lens );
    float fall = - look.z;
    vec3 edge = texture( uEdge, vec2( vAt.x, 0.5 ) ).rgb;
    float from = uFront.x * ( 1.0 + edge.x );
    vec2 inward = normalize( edge.yz );
    // A step along the floor, away from the eye, leads this much deeper into the coat.
    float across = clamp( dot( look.xy, inward ), 0.16, 1.2 );

    // Where the eye meets the floor, and how much floor a pixel covers there. What is out of focus covers more.
    float far = eye / max( fall, 1e-4 );
    float blur = 0.0024 * abs( far - 0.9 ) / far;
    float pixel = far / max( fall, 1e-4 ) / lens * across;
    float foot = pixel * uFront.z;
    float behind = ( far - from ) * across;
    float coated = fall > 1e-4 ? smoothstep( -0.5, 0.5, behind / max( foot * 1.4, pixel * blur ) ) * place.g : 0.0;

    if ( coated <= 0.0 ) {
      // The edge keeps a little light from the concrete in front of it.
      if ( fall > 1e-4 ) bare *= 1.0 - 0.5 * place.g * exp( min( behind, 0.0 ) / ( 0.004 + foot ) );
      colour = film( bare );
      return;
    }

    // The coat stands a little higher than the floor, so the eye meets it a little sooner.
    float near = ( eye - TALL * 1.2 ) / fall, at = far;
    if ( behind < 0.4 ) {
      for ( int i = 0; i < 8; i ++ ) {
        float middle = 0.5 * ( near + at );
        if ( eye - fall * middle > coat( ( middle - from ) * across ) ) near = middle; else at = middle;
      }
    } else at = ( eye - TALL ) / fall;
    behind = max( ( at - from ) * across, 0.0 );
    float deep = coat( behind );
    float step_ = max( 0.0004, foot * 0.6 );
    float steep = ( coat( behind + step_ ) - coat( max( behind - step_, 0.0 ) ) ) / ( step_ + min( behind, step_ ) );

    // It runs out in waves, and levels itself the longer it lies.
    vec2 floor_ = vec2( look.x * at, at );
    float fresh = exp( - behind / 0.42 );
    float wave = sin( behind * 62.0 + edge.x * 22.0 ) * exp( - behind / 0.15 ) * 0.020 * uFront.y;
    vec2 swell = texture( uWaves, floor_ * vec2( 0.62, 0.40 ) ).rg + texture( uWaves, floor_ * vec2( 0.23, 0.15 ) + 0.37 ).rg - 1.0;
    vec2 lean = inward * ( steep + wave ) + swell * ( 0.005 + fresh * ( 0.022 + 0.065 * uFront.y ) ) / ( 1.0 + 0.3 * at );
    vec3 n = normalize( vec3( - lean, 1.0 ) );
    vec3 v = normalize( look );
    float facing = clamp( - dot( v, n ), 0.0, 1.0 );
    vec3 r = reflect( v, n );

    // Near level it mirrors the hall, which is a picture. Steeper parts look up at the roof.
    float ahead = max( r.y, 0.02 );
    vec2 glass = vec2( 0.5 + lens * r.x / ahead, 0.5 - ( lens * r.z / ahead - uGlass.x ) / uGlass.y );
    vec2 dx = dFdx( glass ), dy = dFdy( glass );
    float limit = 0.03 / max( max( length( dx ), length( dy ) ), 0.03 );
    // Never below the foot of the walls.
    glass.y = min( glass.y, 0.5 + uGlass.x / uGlass.y );
    vec3 hall = light( textureGrad( uMirror, glass, dx * limit, dy * limit + vec2( 0.0, 0.0012 + 0.003 * uFront.y * fresh ) ).rrr ) * 1.4;
    float top = ( lens * r.z / ahead - uGlass.x ) / uGlass.y;
    vec3 mirrored = mix( hall, above( r, 0.05 + 0.5 * steep * step_ / NOSE ), max( smoothstep( 0.30, 0.48, top ), smoothstep( 0.2, 0.05, r.y ) ) );
    float shine = 0.047 + 0.953 * pow( 1.0 - facing, 5.0 );

    // What the resin itself throws back, and the concrete through its thin edge.
    vec3 body = TONE * light( place.rrr ) * 1.4 + bare * vec3( 0.42, 0.44, 0.48 ) * exp( - deep / 0.0013 );
    colour = film( mix( bare, mix( body, mirrored, shine ), coated ) );
  }`;

/** A soft line of hills, the same every time. */
function hills(at: number, seed: number) {
  const i = Math.floor(at);
  const f = at - i;
  const value = (n: number) => {
    const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return (x - Math.floor(x)) * 2 - 1;
  };
  return value(i) + (value(i + 1) - value(i)) * f * f * f * (f * (f * 6 - 15) + 10);
}

/** Bare concrete with a coat of resin that runs in over it, up to wherever it is told. */
export class Coat {
  private readonly places = new Map<string, WebGLUniformLocation | null>();
  private readonly edge = new Float32Array(COLUMNS * 4);
  private readonly view: (typeof views)[Shape];
  private program?: WebGLProgram;
  private crop = [0, 0, 1, 1];
  private pixel = 1 / 1440;

  constructor(
    readonly gl: WebGL2RenderingContext,
    private readonly shape: Shape,
  ) {
    this.view = views[shape];
  }

  /** For a canvas of this many pixels across. */
  async load(across: number, wanted: () => boolean) {
    const { gl, shape, view } = this;
    const size = across > (shape === "wide" ? 1700 : 800) ? "" : "-sm";
    const file = (kind: string, sized = size) => `/textures/pour-${shape}-${kind}${sized}.avif`;
    const [program] = await Promise.all([
      build(gl, cover, fragment),
      fetchLight(gl, file("bare", shape === "wide" && across > 3100 ? "-xl" : size), 0, wanted),
      fetchLight(gl, file("mirror"), 1, wanted),
      fetchLight(gl, file("light"), 2, wanted),
      fetchLight(gl, "/textures/floor-resin.webp", 3, wanted, true),
    ]);
    if (!wanted()) return;
    this.program = program;
    gl.useProgram(program);
    ["uBare", "uMirror", "uLight", "uWaves", "uEdge"].forEach((name, unit) => gl.uniform1i(this.place(name), unit));
    gl.uniform4f(this.place("uLens"), view.lens, view.shift, view.ratio, view.eye);
    gl.uniform2f(this.place("uGlass"), view.mirror[0], view.mirror[1]);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, COLUMNS, 1);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const)
      gl.texParameteri(gl.TEXTURE_2D, name, value);
  }

  private place(name: string) {
    if (!this.places.has(name)) this.places.set(name, this.gl.getUniformLocation(this.program!, name));
    return this.places.get(name)!;
  }

  /** Fills a box like `object-fit: cover` does, with this point of the picture held where it is, both as shares. */
  fit(width: number, height: number, sharp: number, x = 0.5, y = 0.5) {
    const { gl, view } = this;
    gl.canvas.width = Math.round(width * sharp);
    gl.canvas.height = Math.round(height * sharp);
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    const scale = Math.max(width, height / view.ratio);
    const [wide, high] = [width / scale, height / (scale * view.ratio)];
    this.crop = [(1 - wide) * x, (1 - high) * y, wide, high];
    this.pixel = wide / gl.canvas.width;
  }

  /** Works out the edge: how far away it is in every column of the picture. It runs ahead in lobes, slanting a little. */
  private run(front: number) {
    const { edge, view } = this;
    const age = Math.log(front);
    const far = new Float64Array(COLUMNS);
    const side = (i: number) => ((i + 0.5) / COLUMNS - 0.5) / view.lens;
    for (let i = 0; i < COLUMNS; i += 1) {
      const way = side(i);
      const share = 1 - way * 0.55 + 0.17 * hills(way * 3.3 + age * 0.55, 1) + 0.06 * hills(way * 8.1 - age * 0.9, 2);
      const guess = front * share;
      const x = way * guess;
      far[i] = guess + 0.13 * Math.min(1, front) * hills(x * 2.1 + 7, 3) + 0.035 * Math.min(1, front) * hills(x * 7.3, 4);
    }
    // Where two lobes meet, thick resin closes the gap. The upright picture looks at a narrower piece of the edge.
    const reach = this.shape === "wide" ? 14 : 26;
    for (let round = 0; round < 3; round += 1) {
      const before = far.slice();
      for (let i = 0; i < COLUMNS; i += 1) {
        let sum = 0;
        for (let k = -reach; k <= reach; k += 1) sum += before[Math.min(Math.max(i + k, 0), COLUMNS - 1)]!;
        far[i] = sum / (2 * reach + 1);
      }
    }
    for (let i = 0; i < COLUMNS; i += 1) {
      const [a, b] = [Math.max(i - 2, 0), Math.min(i + 2, COLUMNS - 1)];
      const [x, y] = [side(b) * far[b]! - side(a) * far[a]!, far[b]! - far[a]!];
      const long = Math.hypot(x, y) || 1;
      edge.set([far[i]! / front - 1, -y / long, x / long, 0], i * 4);
    }
  }

  /** `done` from 0, bare, to 1, all coated. `stir` from 0 to 1 is how much it has just been moving. */
  draw(done: number, stir: number) {
    const { gl, crop, edge } = this;
    const [from, to] = ends[this.shape];
    const front = from * (to / from) ** done;
    this.run(front);
    gl.activeTexture(gl.TEXTURE4);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COLUMNS, 1, gl.RGBA, gl.FLOAT, edge);
    gl.uniform4f(this.place("uCrop"), ...(crop as [number, number, number, number]));
    gl.uniform3f(this.place("uFront"), front, stir, this.pixel);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
