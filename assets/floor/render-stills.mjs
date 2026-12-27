/**
 * Renders the pictures that stand in for the 3D floor, from the same code as the live scene:
 *   public/images/floor-<system>.webp   what each system opens with, 1800 x 1500
 *   public/images/floor-samples.webp    the 16 material samples in the list, 4 x 4
 *
 *   npm install --no-save esbuild playwright
 *   node assets/floor/render-stills.mjs
 */
import { join } from "node:path";
import sharp from "sharp";
import { openStage, root } from "../stage.mjs";

const systems = ["coating", "xcoat", "polishing", "concrete"]; // the order in src/lib/floor-systems.ts
const SAMPLE = 96;

const { open, close } = await openStage(join(import.meta.dirname, "stills.ts"));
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

await close();
