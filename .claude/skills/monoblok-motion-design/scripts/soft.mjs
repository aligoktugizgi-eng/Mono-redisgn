// Lists pictures that are shown larger than they are, which makes them soft.
//
//   node soft.mjs /en/ /en/expertise/                      a PC
//   node soft.mjs /en/ --size 1194x834 --density 2         an iPad Pro
import { base, open, parse, read } from "./browser.mjs";

const { rest, size, density, from } = read(process.argv.slice(2), { size: "1920x1080", density: "1", from: "1.25" });
const [width, height] = parse(size);
const { browser, page } = await open({ width, height, density: Number(density), calm: true });
const soft = new Map();

for (const path of rest.length ? rest : ["/"]) {
  await page.goto(base + path, { waitUntil: "load" });
  const found = await page.evaluate(async (from) => {
    // Drawings have no pixels of their own.
    const images = [...document.images].filter((image) => image.getClientRects().length && !/\.svg/.test(image.currentSrc || image.src));
    for (const image of images) image.loading = "eager";
    await Promise.all(images.map((image) => image.decode().catch(() => {})));
    // A picture with several files tells its size in points, not in pixels. So the file itself is measured.
    const files = new Map();
    const measure = async (address) => {
      const { width, height } = await createImageBitmap(await (await fetch(address)).blob());
      return { width, height };
    };
    for (const { currentSrc } of images) if (!files.has(currentSrc)) files.set(currentSrc, measure(currentSrc));
    const found = [];
    for (const image of images) {
      const file = await files.get(image.currentSrc);
      const box = image.getBoundingClientRect();
      const across = box.width / file.width;
      const times = devicePixelRatio * (getComputedStyle(image).objectFit === "cover" ? Math.max(across, box.height / file.height) : across);
      if (times >= from) found.push([times, `${decodeURIComponent(image.currentSrc).split("/").slice(-1)[0]} ${file.width}x${file.height}, shown ${Math.round(box.width)}x${Math.round(box.height)}`]);
    }
    return found;
  }, Number(from));
  for (const [times, name] of found) if (!soft.has(name)) soft.set(name, [times, path]);
}
await browser.close();
const list = [...soft].sort(([, [a]], [, [b]]) => b - a);
console.log(`${rest.length || 1} pages at ${size}, density ${density}: ${list.length} soft pictures`);
for (const [name, [times, path]] of list) console.log(`${times.toFixed(2)} times too large: ${name} on ${path}`);
