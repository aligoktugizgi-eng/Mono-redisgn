/** Runs a bundled scene in a browser without a graphics card, to photograph it. Needs `npm ci` here and in lab/. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import { chromium } from "playwright";

export const root = join(import.meta.dirname, "..");
const { build } = createRequire(join(root, "lab/"))("esbuild");
/** For a picture that fills the window, and for a smaller one. Any less, and squares show in what is nearly black. */
export const fine = { quality: 91, effort: 6, smartSubsample: true };
export const small = { quality: 86, effort: 6, smartSubsample: true };
const types = { ".webp": "image/webp", ".glb": "model/gltf-binary" };

/** Bundles `entry` and returns a way to open it at a size. The script tells it is ready by setting `window.still`. */
export async function openStage(entry) {
  const script = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: "esm",
    target: "es2022",
    alias: { "@": join(root, "src") },
  });
  const server = createServer(async ({ url }, response) => {
    if (url === "/stills.js") return response.setHeader("content-type", "text/javascript").end(script.outputFiles[0].text);
    if (url === "/") return response.setHeader("content-type", "text/html").end("<!doctype html><style>*{margin:0}</style><body><script type=module src=/stills.js></script>");
    const file = await readFile(join(root, "public", url)).catch(() => null);
    response.writeHead(file ? 200 : 404, { "content-type": types[extname(url)] ?? "" }).end(file);
  }).listen(0);
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  return {
    async open(width, height) {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
      await page.goto(`http://localhost:${server.address().port}/`);
      await page.waitForFunction(() => "still" in window, null, { timeout: 60_000 });
      return page;
    },
    async close() {
      await browser.close();
      server.close();
    },
  };
}
