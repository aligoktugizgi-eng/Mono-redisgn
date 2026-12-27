/**
 * Renders the pictures that stand in for the hall, from the same code as the live scene:
 *   public/images/aisle-wide.webp   2400 x 1350
 *   public/images/aisle-tall.webp   1200 x 1800
 *
 *   npm install --no-save esbuild playwright
 *   node assets/hero/render-stills.mjs
 */
import { join } from "node:path";
import sharp from "sharp";
import { openStage, root } from "../stage.mjs";

const stage = await openStage(join(import.meta.dirname, "stills.ts"));
for (const [name, width, height] of [["wide", 1920, 1080], ["tall", 960, 1440]]) {
  const page = await stage.open(width, height);
  await page.evaluate(() => window.still());
  await sharp(await page.screenshot())
    .resize(width * 1.25, height * 1.25)
    .webp({ quality: 82, effort: 6 })
    .toFile(join(root, `public/images/aisle-${name}.webp`));
}
await stage.close();
