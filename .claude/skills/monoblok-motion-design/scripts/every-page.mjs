// Opens every page the site links to and lists what is broken.
//
//   node every-page.mjs                          all languages on a laptop
//   node every-page.mjs /en/ --size 390x844 --touch   one language on a phone
import { base, open, parse, read } from "./browser.mjs";

const { rest, size, touch } = read(process.argv.slice(2), { size: "1440x900", touch: false });
const [width, height] = parse(size);
const starts = rest.length ? rest : ["/", "/en/", "/ar/"];
// Turkish pages have no prefix, so for them everything counts that has none.
const wanted = (path) => !/\.\w+$/.test(path) && starts.some((start) => (start === "/" ? !/^\/(en|ar)\//.test(path) : path.startsWith(start)));

const { browser, context } = await open({ width, height, touch, calm: true });
const todo = [...starts];
const seen = new Set(todo);
const titles = new Map();
const bad = [];
let busy = 0;

async function check(page, path) {
  const problems = [];
  const onError = ({ message }) => problems.push(`error: ${message.slice(0, 160)}`);
  const onAnswer = (answer) => answer.status() >= 400 && problems.push(`${answer.status()}: ${answer.url()}`);
  page.on("pageerror", onError);
  page.on("response", onAnswer);
  try {
    await page.goto(base + path, { waitUntil: "load", timeout: 20000 });
    const found = await page.evaluate(async () => {
      const wait = (time) => new Promise((done) => setTimeout(done, time));
      // Pictures load on sight.
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 1.5) {
        scrollTo(0, y);
        await wait(35);
      }
      const shown = [...document.images].filter((image) => image.getClientRects().length);
      for (let i = 0; i < 50 && shown.some((image) => !image.complete); i += 1) await wait(80);
      let level = 0;
      const jumps = [...document.querySelectorAll("main :is(h1, h2, h3, h4)")].filter((heading) => {
        const [before, now] = [level, Number(heading.tagName[1])];
        level = now;
        return now > before + 1;
      });
      const named = (element) => element.textContent.trim() || element.ariaLabel || element.querySelector("img[alt]:not([alt=''])");
      return {
        title: `${document.documentElement.lang}: ${document.title}`,
        links: [...document.querySelectorAll("a[href]")].map((link) => link.href),
        problems: [
          document.querySelectorAll("h1").length !== 1 && "not exactly one h1",
          document.documentElement.scrollWidth > innerWidth && `${document.documentElement.scrollWidth - innerWidth} px wider than the window`,
          ...shown.filter((image) => image.complete && !image.naturalWidth).map((image) => `broken picture: ${image.currentSrc || image.src}`),
          ...jumps.map((heading) => `heading level skipped: ${heading.textContent.slice(0, 50)}`),
          [...document.querySelectorAll("a, button")].some((element) => !named(element)) && "a link or button without a name",
          [...document.images].some((image) => !image.hasAttribute("alt")) && "a picture without alt",
          !document.querySelector("meta[name=description]")?.content && "no description",
        ].filter(Boolean),
      };
    });
    problems.push(...found.problems);
    if (titles.has(found.title)) problems.push(`same title as ${titles.get(found.title)}`);
    titles.set(found.title, path);
    for (const href of found.links) {
      const { origin, pathname } = new URL(href);
      if (origin !== new URL(base).origin || seen.has(pathname) || !wanted(pathname)) continue;
      seen.add(pathname);
      todo.push(pathname);
    }
  } catch ({ message }) {
    problems.push(`failed: ${message.slice(0, 160)}`);
  }
  page.off("pageerror", onError);
  page.off("response", onAnswer);
  if (problems.length) bad.push([path, ...problems].join("\n  "));
}

async function visitor() {
  const page = await context.newPage();
  while (todo.length || busy) {
    const path = todo.shift();
    if (!path) {
      await page.waitForTimeout(100);
      continue;
    }
    busy += 1;
    await check(page, path);
    busy -= 1;
  }
}
await Promise.all(Array.from({ length: 4 }, visitor));
await browser.close();
console.log(`${seen.size} pages at ${size}, ${bad.length} with problems`);
if (bad.length) console.log(bad.join("\n"));
