/**
 * Renders the pictures that stand in for the stage with things to pick up on the home page, from the same code as the
 * live scene, for wide and for upright screens: public/images/bench-{wide,tall}.webp
 *
 *   npm install --no-save esbuild playwright
 *   node assets/bench/render-stills.mjs
 */
import { join } from "node:path";
import sharp from "sharp";
import { openStage, root } from "../stage.mjs";

const stage = await openStage(join(import.meta.dirname, "stills.ts"));
for (const [shape, width, height] of [["wide", 1440, 900], ["tall", 450, 850]]) {
  const page = await stage.open(width, height);
  await page.evaluate(() => window.still());
  await sharp(await page.screenshot())
    .resize(...(shape === "wide" ? [1920, 1200] : [900, 1700]))
    .webp({ quality: 80, effort: 6 })
    .toFile(join(root, `public/images/bench-${shape}.webp`));
  await page.close();
}
await stage.close();
