import { useLoader } from "@react-three/fiber";
import { useMemo } from "react";
import { LinearMipmapLinearFilter, Loader, Texture, type WebGLRenderer } from "three";

/** The next frame, or a moment later in a tab that nobody looks at. */
const breath = () =>
  new Promise<void>((go) => {
    const late = setTimeout(go, 150);
    requestAnimationFrame(() => {
      clearTimeout(late);
      go();
    });
  });

/** Lets one caller through in each frame, so that work which many ask for at once is spread out. */
function turnstile() {
  let last = Promise.resolve();
  return () => (last = last.then(breath));
}
const turns = { pictures: turnstile(), shaders: turnstile() };

const plain: ImageBitmapOptions = { premultiplyAlpha: "none", colorSpaceConversion: "none" };

/** Whether the browser unpacks pictures as told. Safari does from version 17, older ones never look at the options. */
const obeys = (() => {
  let answer: Promise<boolean> | undefined;
  return () =>
    (answer ??= (async () => {
      let asked = false;
      const options = { get premultiplyAlpha() { return (asked = true), "none" as const; } };
      await createImageBitmap(new ImageData(1, 1), options);
      return asked;
    })().catch(() => false));
})();

/**
 * Fetches a picture and unpacks it beside the page's own work. As an image element, it would be unpacked at the moment it goes
 * to the graphics card, and the page would stand still meanwhile. `size` can ask for a smaller one.
 */
export async function unpack(url: string, turned = false, size: ImageBitmapOptions = {}) {
  if (await obeys()) {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
    const texture = new Texture(await createImageBitmap(await answer.blob(), { ...plain, ...size, ...(turned && { imageOrientation: "flipY" }) }));
    // Once unpacked, a picture keeps the way up it has.
    texture.flipY = false;
    return texture;
  }
  const image = new Image();
  image.src = url;
  await image.decode();
  const texture = new Texture(image);
  texture.flipY = turned;
  return texture;
}

class Pictures extends Loader<Texture> {
  protected readonly turned: boolean = false;

  override load(url: string, onLoad: (texture: Texture) => void, _: unknown, onError?: (problem: unknown) => void) {
    unpack(url, this.turned).then((texture) => {
      texture.needsUpdate = true;
      onLoad(texture);
    }, onError);
  }
}

/** The same with the first row at the bottom, as three.js turns pictures by itself. */
class TurnedPictures extends Pictures {
  protected override readonly turned = true;
}

/** Pictures for a scene, by name. Suspends until all are unpacked. `settle` then hands them to the graphics card. */
export function usePictures<Name extends string>(files: Record<Name, string>, turned = false) {
  const loaded = useLoader(turned ? TurnedPictures : Pictures, Object.values<string>(files));
  return useMemo(
    () => Object.fromEntries(Object.keys(files).map((name, i) => [name, loaded[i]!])) as Record<Name, Texture>,
    [files, loaded],
  );
}

/** Pixels that go to the graphics card in one frame. A whole picture of 3072 by 3072 would hold up the page for 20 ms. */
const STRIP = 1.2e6;

/** Hands a picture to the graphics card, a large one strip by strip. */
export async function hand(gl: WebGLRenderer, picture: Texture, wanted: () => boolean) {
  await turns.pictures();
  if (!wanted()) return;
  const { image, source } = picture as Texture<ImageBitmap>;
  const rows = Math.ceil(STRIP / image.width);
  const owned = gl.properties.get(picture) as { __webglTexture?: WebGLTexture };
  if (owned.__webglTexture || !(image instanceof ImageBitmap) || image.height <= rows * 1.5) {
    gl.initTexture(picture);
    return;
  }
  // three.js makes room for it and leaves it empty.
  source.dataReady = false;
  gl.initTexture(picture);
  source.dataReady = true;
  const context = gl.getContext() as WebGL2RenderingContext;
  const { TEXTURE_2D, UNPACK_SKIP_ROWS, RGBA, UNSIGNED_BYTE } = context;
  for (let top = 0; top < image.height; top += rows) {
    await turns.pictures();
    if (!wanted()) {
      // Half a picture is no use to whoever asks next.
      picture.needsUpdate = true;
      return;
    }
    gl.state.bindTexture(TEXTURE_2D, owned.__webglTexture!);
    context.pixelStorei(UNPACK_SKIP_ROWS, top);
    context.texSubImage2D(TEXTURE_2D, 0, 0, top, image.width, Math.min(rows, image.height - top), RGBA, UNSIGNED_BYTE, image);
    context.pixelStorei(UNPACK_SKIP_ROWS, 0);
  }
  if (picture.generateMipmaps && picture.minFilter === LinearMipmapLinearFilter) context.generateMipmap(TEXTURE_2D);
  gl.state.unbindTexture();
}

/**
 * Gets a scene ready while the page goes on moving. The pictures go to the graphics card in pieces, one per frame. The shaders
 * are built beside the page, and then each is asked for once: even a finished one lets its first caller wait until the card has
 * a moment, and the first frame would ask for all of them in a row. Rejects if one of them does not build here.
 */
export async function settle(gl: WebGLRenderer, pictures: Iterable<Texture>, compile: () => Promise<unknown>, wanted: () => boolean) {
  const all = async () => {
    for (const picture of pictures) await hand(gl, picture, wanted);
  };
  // three.js asks for this with the first picture. By then the card would be busy with shaders, and the page would wait for its answer.
  gl.capabilities.getMaxAnisotropy();
  await Promise.all([compile(), all()]);
  const context = gl.getContext();
  for (const shader of gl.info.programs ?? []) {
    await turns.shaders();
    if (!wanted()) return;
    const program = shader.program as WebGLProgram;
    if (!context.getProgramParameter(program, context.LINK_STATUS)) {
      console.error("A shader did not build.", context.getProgramInfoLog(program));
      throw new Error("A shader did not build.");
    }
    shader.getUniforms();
  }
}

/**
 * Does jobs a few at a time, and starts no two in the same frame. Made for building shaders: Windows translates each of them for
 * Direct3D, which keeps a processor core busy for up to a second. All at once they would leave none for the page.
 */
export async function inTurn(jobs: (() => Promise<unknown>)[]) {
  const queue = jobs.values();
  const lane = async () => {
    for (const job of queue) {
      await turns.shaders();
      await job();
    }
  };
  const lanes = Math.max(3, Math.round((navigator.hardwareConcurrency || 4) / 4));
  await Promise.all(Array.from({ length: lanes }, lane));
}
