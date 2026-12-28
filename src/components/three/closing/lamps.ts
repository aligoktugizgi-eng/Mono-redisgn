import { gsap } from "@/lib/gsap";
import type { Quality } from "@/lib/three-support";
import { shows } from "../safety";

/** Groups of lamps, counted from the far end of the hall. The files hold the light of each by itself, see assets/closing. */
const GROUPS = 5;
/** How much of the hall has come into view when the first group goes on, and at what share all of them are. */
const [FIRST, ALL] = [0.36, 0.86];
/** Seconds between one switch and the next, however fast the page goes by. */
const APART = 0.15;
/** How quickly a lamp follows its switch, and how little it swings. Below 1 it strikes brighter than it burns. */
const [QUICK, STEADY] = [18, 0.6];
/** Most pixels to draw, in millions. */
const most = { high: 8.4, low: 2.6 } satisfies Record<Quality, number>;

const vertex = `#version 300 es
  uniform vec4 uCrop;
  out vec2 vAt;
  void main() {
    // One triangle that is larger than the picture.
    vec2 at = vec2( ( gl_VertexID << 1 ) & 2, gl_VertexID & 2 );
    vAt = uCrop.xy + vec2( at.x, 1.0 - at.y ) * uCrop.zw;
    gl_Position = vec4( at * 2.0 - 1.0, 0.0, 1.0 );
  }`;

/** The way from light to picture is the one of assets/closing/develop.py, so with all lamps on this is the still picture. */
const fragment = `#version 300 es
  precision highp float;
  uniform sampler2D uFar;
  uniform sampler2D uNear;
  uniform vec3 uFarOn;
  uniform vec2 uNearOn;
  in vec2 vAt;
  out vec4 colour;

  vec3 light( vec3 stored ) {
    vec3 share = pow( stored, vec3( 2.4 ) );
    return share / max( 1.0 - share, 0.02 );
  }

  void main() {
    vec3 far = light( texture( uFar, vAt, -0.5 ).rgb );
    vec3 near = light( texture( uNear, vAt, -0.5 ).rgb );
    vec3 x = ( dot( far, uFarOn ) + dot( near.rg, uNearOn ) ) * vec3( 1.0, 0.988, 0.968 ) + near.b * vec3( 0.36, 0.55, 1.35 );
    x *= 1.1;
    vec3 y = clamp( ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 ), 0.0, 1.0 );
    y *= mix( vec3( 0.90, 0.97, 1.16 ), vec3( 1.0 ), smoothstep( 0.0, 0.16, max( y.r, max( y.g, y.b ) ) ) );
    y = mix( y * 12.92, 1.055 * pow( max( y, 1e-6 ), vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, y ) );
    float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5;
    colour = vec4( mix( vec3( 5.0 / 255.0 ), vec3( 1.0 ), y ) + grain / 255.0, 1.0 );
  }`;

const frame = () => new Promise(requestAnimationFrame);

/** Builds the shader beside the page, so that nothing waits for it. */
async function build(gl: WebGL2RenderingContext) {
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

/** Fetches stored light and hands it to the graphics card in strips, one per frame. */
async function fetchLight(gl: WebGL2RenderingContext, url: string, unit: number, wanted: () => boolean) {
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
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.generateMipmap(TEXTURE_2D);
  gl.texParameteri(TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return { width, height };
}

/**
 * Switches the lamps of the finished hall on, bay by bay from the far end, as it scrolls into view, and off again on the way
 * back. Resolves once the canvas can stand in for the still picture, and returns what takes it all away again.
 */
export async function switchLamps(hall: HTMLElement, canvas: HTMLCanvasElement, shape: "wide" | "tall", quality: Quality, live: () => void, onLost: () => void) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) return;
  const undo: (() => void)[] = [];
  let gone = false;
  const stop = () => {
    if (gone) return;
    gone = true;
    for (const step of undo.splice(0).reverse()) step();
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
  const lost = () => {
    if (gone) return;
    stop();
    onLost();
  };
  canvas.addEventListener("webglcontextlost", lost, { once: true });
  const wanted = () => !gone;

  const ratio = Math.min(window.devicePixelRatio, 3);
  const size = hall.clientWidth * ratio > (shape === "wide" ? 2100 : 850) ? "" : "-sm";
  const [program, picture] = await Promise.all([
    build(gl),
    fetchLight(gl, `/textures/closing-${shape}-a${size}.avif`, 0, wanted),
    fetchLight(gl, `/textures/closing-${shape}-b${size}.avif`, 1, wanted),
  ]).catch((problem: unknown) => {
    stop();
    throw problem;
  });
  if (gone) return stop;
  gl.useProgram(program);
  const place = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform1i(place("uFar"), 0);
  gl.uniform1i(place("uNear"), 1);
  const [crop, farOn, nearOn] = [place("uCrop"), place("uFarOn"), place("uNearOn")];

  /** Fills the box as the still picture does, with the same part of it in sight. */
  const fit = () => {
    const [width, height] = [hall.clientWidth, hall.clientHeight];
    const sharp = Math.min(ratio, Math.sqrt((most[quality] * 1e6) / Math.max(width * height, 1)));
    canvas.width = Math.round(width * sharp);
    canvas.height = Math.round(height * sharp);
    const scale = Math.max(width / picture.width, height / picture.height);
    const [wide, high] = [width / scale / picture.width, height / scale / picture.height];
    const [x = 50, y = 50] = getComputedStyle(hall.querySelector("img")!).objectPosition.split(" ").map(parseFloat);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform4f(crop, ((1 - wide) * x) / 100, ((1 - high) * y) / 100, wide, high);
  };

  const [level, speed] = [new Float32Array(GROUPS), new Float32Array(GROUPS)];
  const draw = () => {
    const [a, b, c, d, e] = level.map((value) => Math.max(value, 0)) as unknown as [number, number, number, number, number];
    gl.uniform3f(farOn, a, b, c);
    gl.uniform2f(nearOn, d, e);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  /** How many groups burn. Every switch waits a moment for the one before it. */
  let on = GROUPS;
  let next = 0;
  /** Lamps that already burn when the canvas takes over do not go out before the visitor's eyes. */
  let held = false;
  const called = () => {
    const { top, height } = hall.getBoundingClientRect();
    const share = (window.innerHeight - top) / Math.max(height, 1);
    return held ? GROUPS : gsap.utils.clamp(0, GROUPS, Math.floor(((share - FIRST) / (ALL - FIRST)) * (GROUPS - 1) + 1));
  };
  /** Puts every lamp where it belongs, without a way there. */
  const set = (groups: number) => {
    on = groups;
    level.forEach((_, i) => (level[i] = i < on ? 1 : 0));
    speed.fill(0);
    draw();
  };
  let last = 0;
  let still = false;
  const tick = () => {
    const now = performance.now() / 1000;
    const passed = Math.min(now - last, 0.1);
    last = now;
    const goal = called();
    if (goal !== on && now >= next) {
      on += Math.sign(goal - on);
      next = now + APART;
    }
    let moves = goal !== on;
    const steps = Math.ceil(passed / 0.008);
    for (let i = 0; i < GROUPS; i += 1) {
      const target = i < on ? 1 : 0;
      for (let k = 0; k < steps; k += 1) {
        speed[i]! += ((target - level[i]!) * QUICK - speed[i]! * 2 * STEADY) * QUICK * (passed / steps);
        level[i]! += speed[i]! * (passed / steps);
      }
      moves ||= Math.abs(target - level[i]!) > 0.002 || Math.abs(speed[i]!) > 0.02;
    }
    if (moves) draw();
    else if (!still) set(on);
    still = !moves;
  };

  fit();
  set(GROUPS);
  if (!(await shows({ getContext: () => gl })) || gone) {
    lost();
    return stop;
  }
  held = hall.getBoundingClientRect().top < window.innerHeight;
  set(called());
  live();

  const sized = new ResizeObserver(() => {
    if (!hall.clientWidth) return;
    fit();
    draw();
  });
  sized.observe(hall);
  const seen = new IntersectionObserver((entries) => {
    gsap.ticker.remove(tick);
    last = performance.now() / 1000;
    if (entries.at(-1)!.isIntersecting) return void gsap.ticker.add(tick);
    held = false;
    set(called());
  });
  seen.observe(hall);
  undo.push(() => sized.disconnect(), () => seen.disconnect(), () => gsap.ticker.remove(tick));
  return stop;
}
