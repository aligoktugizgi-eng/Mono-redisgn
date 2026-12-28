/** Runs a bundled scene in a browser, to photograph it. Cloud computers have no graphics card. There the processor draws. Needs `npm ci` here and in lab/. */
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

/**
 * Bundles `entry` and returns a way to open it at a size. The script tells it is ready by setting `window.still`.
 * What it posts to `/frame` goes to `take`. `packages` is one more folder to find packages in.
 */
export async function openStage(entry, { take, packages } = {}) {
  const script = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: "esm",
    target: "es2022",
    alias: { "@": join(root, "src") },
    nodePaths: packages ? [packages] : [],
  });
  const server = createServer(async (request, response) => {
    const { url } = request;
    if (url === "/frame") {
      const parts = [];
      for await (const part of request) parts.push(part);
      await take?.(Buffer.concat(parts));
      return response.end();
    }
    if (url === "/stills.js") return response.setHeader("content-type", "text/javascript").end(script.outputFiles[0].text);
    if (url === "/") return response.setHeader("content-type", "text/html").end("<!doctype html><style>*{margin:0}</style><body><script type=module src=/stills.js></script>");
    const file = await readFile(join(root, "public", url)).catch(() => null);
    response.writeHead(file ? 200 : 404, { "content-type": types[extname(url)] ?? "" }).end(file);
  }).listen(0);
  const cloud = process.platform === "linux";
  const browser = await chromium.launch({
    channel: cloud ? undefined : "chrome",
    args: [...(cloud ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : []), "--ignore-gpu-blocklist"],
  });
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
