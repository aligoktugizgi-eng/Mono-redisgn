// Takes pictures of a page as a visitor sees it, and says what is wrong with it.
//
//   node look.mjs /en/ --at "#floor-system" --out /tmp/floors
//   node look.mjs /en/ --size 390x844 --touch --at "[data-reveal=slab]" --frames 0,12,24,48,90
//   node look.mjs /en/ --at "[data-floor-panel]" --live --frames 240,300
//
//   --at      where to look: a CSS selector, or pixels from the top. Default: the top.
//   --frames  after how many frames to take a picture, 60 to a second. Default: 120.
//   --live    with 3D. Slow without a graphics card, so everything before the first picture passes undrawn.
//   --density pixels of the screen per pixel of the page, 2 on an iPad. Default: 1.
//   --touch   as a phone or tablet. --calm: with reduced motion.
//   BASE      address of the site, http://localhost:3000 if left out.
import { base, frames, open, parse, read } from "./browser.mjs";

const { rest, size, at, frames: moments, out, density, live, touch, calm } = read(process.argv.slice(2), {
  size: "1194x834",
  at: "0",
  frames: "120",
  out: "look",
  density: "1",
  live: false,
  touch: false,
  calm: false,
});
const [width, height] = parse(size);
const { browser, page, problems } = await open({ width, height, density: Number(density), live, touch, calm });
await page.goto(base + (rest[0] ?? "/"), { waitUntil: "load" });
await page.waitForTimeout(600);

if (!/^\d+$/.test(at) && !(await page.locator(at).count())) {
  console.error(`Nothing on this page matches ${at}`);
  await browser.close();
  process.exit(1);
}
const place = /^\d+$/.test(at)
  ? { top: Number(at), tall: 0 }
  : await page.locator(at).first().evaluate((element) => ({ top: element.getBoundingClientRect().top + scrollY, tall: element.offsetHeight }));
const go = (top) => page.evaluate((top) => scrollTo({ top, behavior: "instant" }), Math.max(0, top));

// Come close first, so that pictures and scripts are loaded, without setting off what happens on arrival.
await go(place.top - height * 1.1);
await frames(page, 6, true);
await page.waitForTimeout(live ? 2500 : 600);
// Then let it come to rest in the middle of the window, or its top a little below the edge if it is taller.
await go(place.top - Math.max(height * 0.1, (height - place.tall) / 2) * (place.top > 0));

let passed = 0;
for (const [i, moment] of moments.split(",").map(Number).entries()) {
  await frames(page, Math.max(1, moment - passed), live && moment - passed > 12);
  if (live) await frames(page, 2);
  passed = moment;
  await page.screenshot({ path: `${out}-${i}.png` });
}

if (live && !(await page.locator("canvas:visible").count())) problems.add("no 3D here, only its still picture");
const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
if (over > 0) problems.add(`${over} px wider than the window`);
console.log(problems.size ? [...problems].join("\n") : "no errors");
await browser.close();
