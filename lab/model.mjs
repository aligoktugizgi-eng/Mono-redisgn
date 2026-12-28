// Checks model files and says what they weigh: npm run model, or npm run model path/to/file.glb
import { readdirSync, readFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { inspect } from "@gltf-transform/functions";
import validator from "gltf-validator";
import { MeshoptDecoder } from "meshoptimizer";

const own = "../public/models/";
const files = process.argv.length > 2 ? process.argv.slice(2) : readdirSync(own).filter((file) => file.endsWith(".glb")).map((file) => own + file);
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
let bad = 0;

for (const file of files) {
  const bytes = new Uint8Array(readFileSync(file));
  const { issues, info } = await validator.validateBytes(bytes);
  bad += issues.numErrors;
  console.log(`${file}: ${Math.round(bytes.length / 1024)} KB, ${info.totalTriangleCount} triangles, ${issues.numErrors} errors, ${issues.numWarnings} warnings`);
  for (const { code, message, pointer } of issues.messages.filter(({ severity }) => severity < 2)) console.log(`   ${code} ${pointer}: ${message}`);
  const { meshes, textures } = inspect(await io.readBinary(bytes));
  for (const mesh of meshes.properties.sort((a, b) => b.size - a.size).slice(0, 8)) console.log(`   ${mesh.name || "mesh"}: ${mesh.glPrimitives} triangles, ${Math.round(mesh.size / 1024)} KB in memory`);
  for (const texture of textures.properties) console.log(`   ${texture.name || texture.uri || "texture"}: ${texture.resolution}, ${Math.round(texture.size / 1024)} KB`);
}
process.exit(bad ? 1 : 0);
