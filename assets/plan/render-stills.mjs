/**
 * Renders the pictures that stand in for the plan of all floors on the references page, from the same code as the live
 * scene, for low windows, tablets and upright screens: public/images/plan-{low,wide,tall}.webp
 *
 *   npm ci && npm ci --prefix lab
 *   node assets/plan/render-stills.mjs
 */
import { join } from "node:path";
import sharp from "sharp";
import { fine, openStage, root } from "../stage.mjs";

const stage = await openStage(join(import.meta.dirname, "stills.ts"));
for (const [shape, width, height] of [["low", 1440, 720], ["wide", 1440, 900], ["tall", 450, 850]]) {
  const page = await stage.open(width, height);
  await page.evaluate((shape) => window.still(shape), shape);
  await sharp(await page.screenshot())
    .resize(...{ low: [2880, 1440], wide: [2560, 1600], tall: [900, 1700] }[shape])
    .webp(fine)
    .toFile(join(root, `public/images/plan-${shape}.webp`));
  await page.close();
}
await stage.close();
