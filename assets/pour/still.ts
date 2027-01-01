/** Browser side of render-still.mjs: draws one moment of the floor being coated, without the page around it. */
import { Coat, type Shape } from "@/components/three/pour/coat";

const canvas = document.body.appendChild(document.createElement("canvas"));
const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true })!;
const coats = new Map<Shape, Promise<Coat>>();

async function still(shape: Shape, done: number, stir = 0) {
  if (!coats.has(shape)) {
    const coat = new Coat(gl, shape);
    coats.set(shape, coat.load(innerWidth * devicePixelRatio, () => true).then(() => coat));
  }
  const coat = await coats.get(shape)!;
  canvas.style.cssText = `display:block;width:${innerWidth}px;height:${innerHeight}px`;
  coat.fit(innerWidth, innerHeight, devicePixelRatio);
  coat.draw(done, stir);
  gl.finish();
}

Object.assign(window, { still });
