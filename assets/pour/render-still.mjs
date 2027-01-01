/**
 * Draws the pictures that stand in for the floor that is coated on the home page, from the same code as the live scene, for
 * wide and for upright screens: public/images/pour-{wide,tall}.webp. Run develop.py first.
 *
 *   npm ci && npm ci --prefix lab
 *   node assets/pour/render-still.mjs [wide|tall]
 */
import { join } from "node:path";
import sharp from "sharp";
import { fine, openStage, root } from "../stage.mjs";

const stage = await openStage(join(import.meta.dirname, "still.ts"));
for (const [shape, width, height, done] of [["wide", 1440, 720, 0.84], ["tall", 750, 1200, 0.82]]) {
  if (process.argv[2] && process.argv[2] !== shape) continue;
  const page = await stage.open(width, height);
  await page.evaluate(([shape, done]) => window.still(shape, done, 0.3), [shape, done]);
  await sharp(await page.screenshot()).webp(fine).toFile(join(root, `public/images/pour-${shape}.webp`));
  await page.close();
}
await stage.close();
