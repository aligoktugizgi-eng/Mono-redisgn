/**
 * Makes the files that visitors download from the pictures in public/images and public/photos: each picture in the widths
 * listed in src/lib/pictures.json, as AVIF and as WebP, and a card with the logo for every page, shown when someone shares a link.
 *
 * `npm run build` runs this first. It skips what is up to date and removes what is no longer needed.
 */
import { mkdir, readFile, readdir, rm, stat } from "node:fs/promises";
import { availableParallelism } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const pub = path.join(root, "public");
const out = path.join(pub, "sized");
const settings = path.join(root, "src/lib/pictures.json");
const { widths, cards } = JSON.parse(await readFile(settings, "utf8"));

const age = (file) => stat(file).then((s) => s.mtimeMs, () => 0);
const recipe = Math.max(await age(fileURLToPath(import.meta.url)), await age(settings));
const list = async (folder) => (await readdir(path.join(pub, folder), { recursive: true })).filter((f) => f.endsWith(".webp")).map((f) => path.join(folder, f));
const pictures = [...(await list("images")), ...(await list("photos"))];

/** Photographs hide more than the 3D pictures do, where squares would show in what is nearly black. */
const quality = (source) => (source.includes(`${path.sep}photos${path.sep}`) ? 82 : 88);

/**
 * Never larger than it is. The widest size is what the largest screens get.
 * The setting for AVIF was found by comparing: on the darkest concrete it holds clearly more of the grain than the WebP, in less data.
 */
async function size(source, target, width) {
  const picture = sharp(source).resize({ width, withoutEnlargement: true });
  if (target.endsWith(".avif")) picture.avif({ quality: 70, effort: 3, chromaSubsampling: "4:2:0" });
  else picture.webp({ quality: quality(source), effort: 5, smartSubsample: true });
  await picture.toFile(target);
}

const shade = Buffer.from(
  '<svg width="1200" height="630"><linearGradient id="g" x1="0" y1="1" x2="0" y2="0"><stop stop-color="#050505" stop-opacity=".85"/><stop offset=".45" stop-color="#050505" stop-opacity="0"/></linearGradient><rect width="1200" height="630" fill="url(#g)"/></svg>',
);

/** A JPEG, because every messenger and network can read one. */
async function card(source, target) {
  const logo = path.join(pub, "images/monoblok-logo-white.png");
  await sharp(source)
    .resize(1200, 630)
    .composite([{ input: shade }, { input: logo, left: 56, top: 630 - 77 - 52 }])
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(target);
}

/** Logos are too small to gain from it. */
const formats = (f) => (f.startsWith(path.join("photos", "logos")) ? [f] : [f, f.replace(/webp$/, "avif")]);
const partners = pictures.filter((f) => path.dirname(f) === path.join("photos", "partners")).map((f) => [path.basename(f, ".webp"), f]);
const jobs = [
  ...pictures.flatMap((f) => widths.flatMap((width) => formats(f).map((to) => ({ from: f, to: path.join(String(width), to), make: (a, b) => size(a, b, width) })))),
  ...[...Object.entries(cards).map(([page, f]) => [page, `${f}.webp`]), ...partners].map(([page, f]) => ({ from: f, to: path.join("cards", `${page}.jpg`), make: card })),
];

const wanted = new Set(jobs.map(({ to }) => to));
await mkdir(out, { recursive: true });
for (const entry of await readdir(out, { recursive: true, withFileTypes: true })) {
  const file = path.join(entry.parentPath, entry.name);
  if (entry.isFile() && !wanted.has(path.relative(out, file))) await rm(file);
}

let made = 0;
sharp.concurrency(1);
async function work() {
  for (let job = jobs.pop(); job; job = jobs.pop()) {
    const [from, to] = [path.join(pub, job.from), path.join(out, job.to)];
    if ((await age(to)) > Math.max(await age(from), recipe)) continue;
    await mkdir(path.dirname(to), { recursive: true });
    await job.make(from, to);
    made++;
  }
}
const total = jobs.length;
await Promise.all(Array.from({ length: availableParallelism() }, work));
console.log(`Pictures: ${made} made, ${total - made} up to date.`);
