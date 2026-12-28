// A part drawn as text becomes a model: npm run part ../assets/hero/cad/guard.sculta
// Sculta builds it and refuses open or broken shapes, the glTF Validator checks the file, and Jolteon draws it.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { basename, relative, resolve } from "node:path";
import { draw, load, studio } from "./jolteon.mjs";

const source = resolve(process.argv[2] ?? "../assets/hero/cad/guard.sculta");
const name = basename(source, ".sculta");
const model = source.replace(/\.sculta$/, ".glb");
const run = (file, ...rest) => execFileSync(process.execPath, [file, ...rest], { stdio: "inherit" });

mkdirSync("results", { recursive: true });
run("node_modules/sculta-3d/bin/sculta.mjs", "eval", "--strict", "--scene", "--out", model, "--draw", `results/${name}.svg`, source);
run("model.mjs", model);
await load(model, "model");
writeFileSync(`results/${name}.png`, draw(studio("model", { across: -128, up: 26, samples: 16 })).png);
console.log(`${relative(".", model)}, with a drawing and a picture in results/${name}.svg and .png`);
