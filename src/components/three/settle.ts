import { useLoader } from "@react-three/fiber";
import { useMemo } from "react";
import { Loader, Texture, type WebGLRenderer } from "three";

/** Waits for the next frame, or for a moment in a tab that nobody looks at. */
const breath = () =>
  new Promise<void>((go) => {
    const late = setTimeout(go, 150);
    requestAnimationFrame(() => {
      clearTimeout(late);
      go();
    });
  });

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

async function unpack(url: string, turned: boolean) {
  if (await obeys()) {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
    const texture = new Texture(await createImageBitmap(await answer.blob(), turned ? { ...plain, imageOrientation: "flipY" } : plain));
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

/**
 * Fetches pictures and unpacks them beside the page's own work. As image elements, they would be unpacked at the moment
 * they go to the graphics card, and the page would stand still meanwhile.
 */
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

/**
 * Gets a scene ready while the page goes on moving. One picture per frame goes to the graphics card. The shaders are built
 * beside the page, and then each is asked for once: even a finished one lets its first caller wait until the card has a
 * moment, and the first frame would ask for all of them in a row. Rejects if one of them does not build here.
 */
export async function settle(gl: WebGLRenderer, pictures: Iterable<Texture>, compile: () => Promise<unknown>, wanted: () => boolean) {
  const hand = async () => {
    for (const picture of pictures) {
      await breath();
      if (!wanted()) return;
      gl.initTexture(picture);
    }
  };
  await Promise.all([compile(), hand()]);
  const context = gl.getContext();
  for (const shader of gl.info.programs ?? []) {
    await breath();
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
 * Does jobs a few at a time. Made for building shaders: Windows translates each of them for Direct3D, which keeps a
 * processor core busy for up to a second. All at once they would leave none for the page.
 */
export async function inTurn(jobs: (() => Promise<unknown>)[]) {
  const queue = jobs.values();
  const lane = async () => {
    for (const job of queue) await job();
  };
  const lanes = Math.max(3, Math.round((navigator.hardwareConcurrency || 4) / 4));
  await Promise.all(Array.from({ length: lanes }, lane));
}
