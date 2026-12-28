/**
 * Renders the pictures that stand in for the hall, from the same code as the live scenes, for wide and for upright screens:
 *   public/images/aisle-{wide,tall}.webp       the aisle at the top of the home page
 *   public/images/dock-{wide,tall}.webp        the dock door of the contact page, as it starts
 *   public/images/dock-open-{wide,tall}.webp   and as it ends
 *   public/images/{levelling,testing,maintenance}{,-done}-{wide,tall}.webp   the floor in each service, before and after
 *   public/images/floor-{uneven,worn,renewed}.webp   one floor from one place, for visitors to compare. Drawn as "compare"
 *
 *   npm ci && npm ci --prefix lab
 *   node assets/hero/render-stills.mjs [name]
 */
import { join } from "node:path";
import sharp from "sharp";
import { fine, openStage, root, small } from "../stage.mjs";

const pictures = { aisle: ["aisle"], dock: ["dock"], "dock-open": ["dock", 9] };
for (const service of ["levelling", "testing", "maintenance"]) Object.assign(pictures, { [service]: [service], [`${service}-done`]: [service, 9] });
const only = process.argv[2];

const stage = await openStage(join(import.meta.dirname, "stills.ts"));
for (const [shape, width, height] of [["wide", 1920, 1080], ["tall", 960, 1440]]) {
  for (const [name, moment] of Object.entries(pictures)) {
    if (only && only !== name) continue;
    const page = await stage.open(width, height);
    await page.evaluate((moment) => window.still(...moment), moment);
    await sharp(await page.screenshot())
      .resize(Math.round(width * 1.3334), Math.round(height * 1.3334))
      .webp(fine)
      .toFile(join(root, `public/images/${name}-${shape}.webp`));
    await page.close();
  }
}
if (!only || only === "compare") {
  const page = await stage.open(1920, 1080);
  for (const [name, ...floor] of [["uneven", "levelling", true], ["worn", "maintenance", true], ["renewed", "levelling", false]]) {
    await page.evaluate((floor) => window.compare(...floor), floor);
    await sharp(await page.screenshot())
      .resize(2560)
      .webp(small)
      .toFile(join(root, `public/images/floor-${name}.webp`));
  }
}
await stage.close();
