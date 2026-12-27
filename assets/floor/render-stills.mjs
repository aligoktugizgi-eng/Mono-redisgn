/**
 * Renders the pictures that stand in for the 3D floor, from the same code as the live scene:
 *   public/images/floor-<system>.webp   what each system opens with, 1800 x 1500
 *   public/images/floor-samples.webp    the 16 material samples in the list, 4 x 4
 *   public/images/<system>-wide.webp    how each system's own page opens, 2400 x 1400
 *   public/images/<system>-tall.webp    the same for upright screens, 1200 x 2000
 *   public/images/<system>-1-wide.webp  the scenes that follow, from 1 to 5, and -tall, at two thirds of the size
 *
 *   npm install --no-save esbuild playwright
 *   node assets/floor/render-stills.mjs [viewer|film]
 */
import { join } from "node:path";
import sharp from "sharp";
import { openStage, root } from "../stage.mjs";

const systems = ["coating", "xcoat", "polishing", "concrete"]; // the order in src/lib/floor-systems.ts
const SAMPLE = 96;

const { open, close } = await openStage(join(import.meta.dirname, "stills.ts"));
const only = process.argv[2];

async function viewer() {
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
}

/** The same frames as in src/components/three/floor/story.ts. */
async function film(crop, width, height) {
  const page = await open(width, height);
  for (const system of systems) {
    for (let scene = 0; scene <= 5; scene++) {
      await page.evaluate(([id, at]) => window.film(id, at), [system, scene]);
      const picture = sharp(await page.screenshot());
      if (scene) picture.resize(Math.round(width * 1.333));
      await picture.webp({ quality: scene ? 78 : 82, effort: 6 }).toFile(join(root, `public/images/${system}${scene ? `-${scene}` : ""}-${crop}.webp`));
    }
  }
}

if (only !== "film") await viewer();
if (only !== "viewer") await Promise.all([film("wide", 1200, 700), film("tall", 600, 1000)]);
await close();
