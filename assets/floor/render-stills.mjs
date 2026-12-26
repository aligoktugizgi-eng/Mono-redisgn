/**
 * Renders the pictures that stand in for the 3D floor, from the same code as the live scene:
 *   public/images/floor-<system>.webp   what each system opens with, 1800 x 1500
 *   public/images/floor-samples.webp    the 16 material samples in the list, 4 x 4
 *
 *   npm install --no-save esbuild playwright
 *   node assets/floor/render-stills.mjs
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";

const root = join(import.meta.dirname, "../..");
const systems = ["coating", "xcoat", "polishing", "concrete"]; // the order in src/lib/floor-systems.ts
const SAMPLE = 96;

const script = await build({
  entryPoints: [join(import.meta.dirname, "stills.ts")],
  bundle: true,
  write: false,
  format: "esm",
  target: "es2022",
  alias: { "@": join(root, "src") },
});
const types = { ".webp": "image/webp", ".glb": "model/gltf-binary" };
const server = createServer(async ({ url }, response) => {
  if (url === "/stills.js") return response.setHeader("content-type", "text/javascript").end(script.outputFiles[0].text);
  if (url === "/") return response.setHeader("content-type", "text/html").end("<!doctype html><style>*{margin:0}</style><body><script type=module src=/stills.js></script>");
  const file = await readFile(join(root, "public", url)).catch(() => null);
  response.writeHead(file ? 200 : 404, { "content-type": types[extname(url)] ?? "" }).end(file);
}).listen(0);

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const open = async (width, height) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => "still" in window, null, { timeout: 60_000 });
  return page;
};

const wide = await open(1200, 1000);
for (const system of systems) {
  await wide.evaluate((id) => window.still(id), system);
  const picture = sharp(await wide.screenshot()).resize(1800, 1500);
  await picture.webp({ quality: 84, effort: 6 }).toFile(join(root, `public/images/floor-${system}.webp`));
}

const small = await open(300, 300);
const tiles = [];
for (const [y, system] of systems.entries()) {
  for (let x = 0; x < 4; x++) {
    await small.evaluate(([id, row]) => window.sample(id, row), [system, x]);
    const input = await sharp(await small.screenshot()).resize(SAMPLE, SAMPLE).toBuffer();
    tiles.push({ input, left: x * SAMPLE, top: y * SAMPLE });
  }
}
await sharp({ create: { width: 4 * SAMPLE, height: 4 * SAMPLE, channels: 3, background: "#0a0a0a" } })
  .composite(tiles)
  .webp({ quality: 82, effort: 6 })
  .toFile(join(root, "public/images/floor-samples.webp"));

await browser.close();
server.close();
