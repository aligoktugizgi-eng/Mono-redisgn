/** Light that Blender worked out beforehand and that is kept in pictures. See `pack` in assets/closing and assets/pour. */

/** Covers the canvas with one triangle that is larger than it. `vAt` is the place in the picture, from its upper left corner. */
export const cover = `#version 300 es
  uniform vec4 uCrop;
  out vec2 vAt;
  void main() {
    vec2 at = vec2( ( gl_VertexID << 1 ) & 2, gl_VertexID & 2 );
    vAt = uCrop.xy + vec2( at.x, 1.0 - at.y ) * uCrop.zw;
    gl_Position = vec4( at * 2.0 - 1.0, 0.0, 1.0 );
  }`;

/** Takes light out of a stored picture. */
export const unpack = `
  vec3 light( vec3 stored ) {
    vec3 share = pow( stored, vec3( 2.4 ) );
    return share / max( 1.0 - share, 0.02 );
  }`;

/** From light to picture, as `film` in assets/closing/develop.py: soft shoulder, shadows that lean to navy, no black deeper than the page's. */
export const film = `
  vec4 film( vec3 x ) {
    x *= 1.1;
    vec3 y = clamp( ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 ), 0.0, 1.0 );
    y *= mix( vec3( 0.90, 0.97, 1.16 ), vec3( 1.0 ), smoothstep( 0.0, 0.16, max( y.r, max( y.g, y.b ) ) ) );
    y = mix( y * 12.92, 1.055 * pow( max( y, 1e-6 ), vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, y ) );
    float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5;
    return vec4( mix( vec3( 5.0 / 255.0 ), vec3( 1.0 ), y ) + grain / 255.0, 1.0 );
  }`;

const frame = () => new Promise(requestAnimationFrame);

/** Builds a shader beside the page, so that nothing waits for it. */
export async function build(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  const beside = gl.getExtension("KHR_parallel_shader_compile");
  while (beside && !gl.isContextLost() && !gl.getProgramParameter(program, beside.COMPLETION_STATUS_KHR)) await frame();
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "The light did not build.");
  return program;
}

/** Fetches a picture and hands it to the graphics card in strips, one per frame. `tiles` is for patterns that go on beyond their edge. */
export async function fetchLight(gl: WebGL2RenderingContext, url: string, unit: number, wanted: () => boolean, tiles = false) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  const image = await createImageBitmap(await answer.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const { TEXTURE_2D, UNPACK_SKIP_ROWS } = gl;
  const { width, height } = image;
  const texture = gl.createTexture();
  const rows = Math.ceil(800_000 / width);
  for (let top = 0; top < height && wanted(); top += rows) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(TEXTURE_2D, texture);
    if (!top) gl.texStorage2D(TEXTURE_2D, Math.floor(Math.log2(Math.max(width, height))) + 1, gl.RGBA8, width, height);
    gl.pixelStorei(UNPACK_SKIP_ROWS, top);
    gl.texSubImage2D(TEXTURE_2D, 0, 0, top, width, Math.min(rows, height - top), gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.pixelStorei(UNPACK_SKIP_ROWS, 0);
    await frame();
  }
  image.close();
  if (!wanted()) return { width, height };
  const edge = tiles ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.generateMipmap(TEXTURE_2D);
  gl.texParameteri(TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(TEXTURE_2D, gl.TEXTURE_WRAP_S, edge);
  gl.texParameteri(TEXTURE_2D, gl.TEXTURE_WRAP_T, edge);
  return { width, height };
}
