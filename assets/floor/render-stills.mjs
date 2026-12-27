/**
 * Renders the pictures that stand in for the 3D floor, from the same code as the live scene:
 *   public/images/floor-<system>.webp   what each system opens with, 1800 x 1500
 *   public/images/floor-samples.webp    the 16 material samples in the list, 4 x 4
 *   public/images/<system>-wide.webp    how each system's own page opens, 2400 x 1400
 *   public/images/<system>-tall.webp    the same for upright screens, 1200 x 2000
 *   public/images/<system>-1-wide.webp  the scenes that follow, from 1 to 5, and -tall, at two thirds of the size
 *   public/images/range-wide.webp       how the page of all systems opens, and -tall. Its scenes are the opening pictures above
 *   public/images/hall-floor-wide.webp  the empty floor behind the call to action, 2400 x 760, and -tall, 900 x 1000
 *
 *   npm install --no-save esbuild playwright
 *   node assets/floor/render-stills.mjs [viewer|film|hall] [one scene of the films, 0 to 5, or all] [one system]
 */
import { join } from "node:path";
import sharp from "sharp";
import { openStage, root } from "../stage.mjs";

const systems = ["coating", "xcoat", "polishing", "concrete"]; // the order in src/lib/floor-systems.ts
const SAMPLE = 96;

const { open, close } = await openStage(join(import.meta.dirname, "stills.ts"));
const [, , only, one = "all", system_] = process.argv;
const drawn = (system) => !system_ || system === system_;

async function viewer() {
  const wide = await open(1200, 1000);
  for (const system of systems.filter(drawn)) {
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
  for (const system of [...systems, "range"].filter(drawn)) {
    for (let scene = 0; scene <= (system === "range" ? 0 : 5); scene++) {
      if (one !== "all" && scene !== Number(one)) continue;
      await page.evaluate(([id, at]) => window.film(id, at), [system, scene]);
      const picture = sharp(await page.screenshot());
      if (scene) picture.resize(Math.round(width * 1.333));
      await picture.webp({ quality: scene ? 78 : 82, effort: 6 }).toFile(join(root, `public/images/${system}${scene ? `-${scene}` : ""}-${crop}.webp`));
    }
  }
}

async function hall(crop, width, height, ...view) {
  const page = await open(width, height);
  await page.evaluate((view) => window.hall(...view), view);
  await sharp(await page.screenshot()).webp({ quality: 76, effort: 6 }).toFile(join(root, `public/images/hall-floor-${crop}.webp`));
}

const wanted = (part) => !only || only === part;
if (wanted("viewer")) await viewer();
if (wanted("film")) await Promise.all([film("wide", 1200, 700), film("tall", 600, 1000)]);
if (wanted("hall")) {
  await hall("wide", 1200, 380, [-1.8, 1.5, 5.4], [-3.7, 0.1, 0.4], 25);
  await hall("tall", 450, 500, [-0.3, 1.6, 5.4], [-0.6, 0.5, 0], 42);
}
await close();
