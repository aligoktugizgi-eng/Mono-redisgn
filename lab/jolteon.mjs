// A picture of a model without a browser, by Jolteon's path tracer. It judges framing and light too.
//   npm run render ../public/models/floor.glb
//   npm run render scene.jolt            a scene of your own, see https://github.com/wrong-nebula/jolteon
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { dequantize, uninstance } from "@gltf-transform/functions";
import { MeshoptDecoder } from "meshoptimizer";

const { instance } = await WebAssembly.instantiate(readFileSync(new URL("vendor/jolteon/jolteon.wasm", import.meta.url)), {});
const jolteon = instance.exports;
const session = jolteon.jolteon_session_new();

/** Calls a function of the program with texts or bytes, and returns what it answers as bytes. */
function call(name, ...parts) {
  const given = parts.map((part) => (typeof part === "string" ? new TextEncoder().encode(part) : part));
  const places = given.map((bytes) => (bytes instanceof Uint8Array ? jolteon.jolteon_alloc(bytes.length) : 0));
  given.forEach((bytes, i) => bytes instanceof Uint8Array && new Uint8Array(jolteon.memory.buffer, places[i], bytes.length).set(bytes));
  const length = jolteon[name](session, ...given.flatMap((bytes, i) => (bytes instanceof Uint8Array ? [places[i], bytes.length] : [bytes])));
  given.forEach((bytes, i) => bytes instanceof Uint8Array && jolteon.jolteon_dealloc(places[i], bytes.length));
  const answer = new Uint8Array(jolteon.memory.buffer, jolteon.jolteon_result_ptr(), length).slice();
  if (jolteon.jolteon_result_is_err()) throw new Error(new TextDecoder().decode(answer));
  return answer;
}

/** Loads a model. The site's own are compressed and repeat their parts, so they are unpacked first. */
export async function load(file, name) {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const model = await io.read(file);
  await model.transform(uninstance(), dequantize());
  model.getRoot().listExtensionsUsed().find((used) => used instanceof EXTMeshoptCompression)?.dispose();
  call("jolteon_session_load", name, "glb", await io.writeBinary(model));
}

/** Draws a scene in Jolteon's own language. Returns the picture and what it says about it. */
export function draw(scene, strict = false) {
  const says = new TextDecoder().decode(call("jolteon_session_eval", scene, strict ? 1 : 0));
  return { says, png: call("jolteon_session_export", "png") };
}

/** The dark studio of the site: one long lamp over the piece, a cooler one behind it. */
export const studio = (model, { across = 32, up = 24, samples = 24, size = "960, 720" } = {}) => `
stage = studio_cyclorama(size=22, color=(0.012, 0.013, 0.016), rough=0.8)
piece = ${model} | place(z=0)
rig = env("product_dark_rim", ev=-1.2, rot=20)
  + area_light("lamp", size=(3.4, 0.5), ev=4.4, temp=6300) | aim(piece, az=25, el=58, dist=4.5)
  + area_light("back", size=(1.4, 2.6), ev=3.2, temp=8200) | aim(piece, az=-150, el=24, dist=5)
cam = camera(fov=32) | frame(piece, fill=0.8, az=${across}, el=${up})
render(engine="pt", res=(${size}), spp=${samples}, tone="agx", denoise="atrous", bloom=0.02)`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = resolve(process.argv[2] ?? "../public/models/floor.glb");
  const start = performance.now();
  let scene;
  if (extname(file) === ".jolt") {
    // Without a browser or files of its own, it cannot fetch a model by itself. So import("a.glb", as="a") is done here.
    scene = readFileSync(file, "utf8");
    for (const [whole, model, name] of scene.matchAll(/import\("([^"]+)",\s*as="(\w+)"\)/g)) {
      await load(resolve(dirname(file), model), name);
      scene = scene.replace(whole, name);
    }
  } else {
    await load(file, "model");
    scene = studio("model");
  }
  const { says, png } = draw(scene);
  mkdirSync("results", { recursive: true });
  const picture = `results/${basename(file, extname(file))}.png`;
  writeFileSync(picture, png);
  console.log(`${says}\n${picture}, ${((performance.now() - start) / 1000).toFixed(1)} s`);
}
