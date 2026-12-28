/**
 * Draws the film of the floor. Needs `npm ci` here and in lab/, a graphics card for the full quality, and FFmpeg.
 *   node render.mjs look [seconds …]           pictures of single moments, side by side (SIZE, EXPOSURES, ACROSS, NAME; PART=left,top,width looks closer)
 *   node render.mjs draft                      the whole film, small and rough
 *   node render.mjs film [1920x1080] [from] [to]   one part in full quality
 */
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { openStage } from "../stage.mjs";

const out = join(import.meta.dirname, "out");
await mkdir(out, { recursive: true });
const [task = "look", ...rest] = process.argv.slice(2);
/** Where the pixels of the next frame go. */
let take = async () => {};
const stage = await openStage(join(import.meta.dirname, "film.ts"), { take: (pixels) => take(pixels), packages: join(import.meta.dirname, "../../lab/node_modules") });

/** Opens the scene at a size in real pixels. */
async function open(size) {
  const [width, height] = size.split("x").map(Number);
  const page = await stage.open(width / 2, height / 2);
  console.log(`${size}, drawn by ${await page.evaluate(() => window.card)}`);
  return { page, width, height };
}

/** Draws frames one after the other into a file without loss. */
async function shoot({ page, width, height }, { from, to, rate, exposures, file }) {
  const coder = spawn(process.env.FFMPEG ?? "ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${width}x${height}`, "-r", String(rate), "-i", "-", "-vf", "vflip", "-c:v", "ffv1", "-level", "3", "-pix_fmt", "bgr0", join(out, file)], { stdio: ["pipe", "inherit", "inherit"] });
  take = async (pixels) => {
    if (!coder.stdin.write(pixels)) await once(coder.stdin, "drain");
  };
  const [first, last] = [Math.round(from * rate), Math.round(to * rate)];
  const start = performance.now();
  await page.evaluate(
    async ([first, last, rate, exposures]) => {
      for (let i = first; i < last; i++) await window.shoot(i / rate, rate, exposures);
    },
    [first, last, rate, exposures],
  );
  coder.stdin.end();
  await once(coder, "close");
  console.log(`${file}: ${last - first} frames in ${((performance.now() - start) / 1000).toFixed(0)} s`);
}

if (task === "look") {
  const size = process.env.SIZE ?? "640x360";
  const exposures = Number(process.env.EXPOSURES ?? 1);
  const moments = rest.length ? rest.map(Number) : Array.from({ length: 24 }, (_, i) => i * 1.1 + 0.4);
  const { page, width, height } = await open(size);
  if (process.env.PART) await page.evaluate((part) => window.magnify(...part), process.env.PART.split(",").map(Number));
  const tiles = [];
  take = async (pixels) => tiles.push(await sharp(pixels, { raw: { width, height, channels: 4 } }).flip().removeAlpha().png().toBuffer());
  for (const seconds of moments) await page.evaluate(([at, exposures]) => window.shoot(at, 60, exposures), [seconds, exposures]);
  const across = Math.min(Number(process.env.ACROSS ?? 4), tiles.length);
  await sharp({ create: { width: across * (width + 4), height: Math.ceil(tiles.length / across) * (height + 4), channels: 3, background: "#404040" } })
    .composite(tiles.map((input, i) => ({ input, left: (i % across) * (width + 4), top: Math.floor(i / across) * (height + 4) })))
    .png()
    .toFile(join(out, `${process.env.NAME ?? "look"}.png`));
}
if (task === "draft") await shoot(await open(process.env.SIZE ?? "480x270"), { from: 0, to: 26, rate: 12, exposures: 1, file: "draft.mkv" });
if (task === "film") {
  const [size = "1920x1080", from = 0, to = 26] = rest;
  await shoot(await open(size), { from: Number(from), to: Number(to), rate: 60, exposures: 64, file: `film-${size}-${from}.mkv` });
}
await stage.close();
