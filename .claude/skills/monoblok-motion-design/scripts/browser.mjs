// What the other scripts share: a browser that plays the site evenly, however slow the computer is.
import { createRequire } from "node:module";

const load = () => {
  const require = createRequire(import.meta.url);
  for (const name of ["@playwright/test", "playwright"]) {
    try {
      return require(name);
    } catch {}
  }
  console.error("Playwright is missing. Run `npm ci` in the project first.");
  process.exit(1);
};
const { chromium } = load();

export const base = process.env.BASE ?? "http://localhost:3000";

/** "1194x834" as numbers. */
export const parse = (size) => size.split("x").map(Number);

/** Reads `--name value` and `--flag`. What stands alone lands in `rest`. */
export function read(argv, defaults) {
  const options = { ...defaults, rest: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const name = argv[i].startsWith("--") && argv[i].slice(2);
    if (!name) options.rest.push(argv[i]);
    else if (typeof defaults[name] === "boolean") options[name] = true;
    else options[name] = argv[(i += 1)];
  }
  return options;
}

/**
 * Opens a window. Every animation frame counts as `step` milliseconds, however long it took to draw. Without a graphics
 * card a 3D frame takes a second or more, and motion still looks as it does at 60 frames per second.
 */
export async function open({ width, height, density = 1, touch = false, calm = false, live = false, step = 1000 / 60 }) {
  const browser = await chromium.launch({
    // Cloud sessions bring a browser along. Elsewhere it is the Chrome that is already there.
    channel: process.env.PLAYWRIGHT_BROWSERS_PATH ? undefined : "chrome",
    // Without a graphics card the processor draws the 3D. Everywhere else the card does.
    args: !live ? [] : process.platform === "linux" ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] : ["--ignore-gpu-blocklist"],
  });
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: density,
    isMobile: touch,
    hasTouch: touch,
    reducedMotion: calm ? "reduce" : "no-preference",
  });
  const page = await context.newPage();
  const problems = new Set();
  page.on("pageerror", ({ message }) => problems.add(`error: ${message.slice(0, 200)}`));
  page.on("console", (line) => line.type() === "error" && !/WebGL|GL Driver/.test(line.text()) && problems.add(`console: ${line.text().slice(0, 200)}`));
  page.on("response", (answer) => answer.status() >= 400 && problems.add(`${answer.status()}: ${answer.url()}`));

  await page.addInitScript(
    ({ live, step }) => {
      // A picture can only be taken of a canvas that keeps it. Scenes also refuse computers without a graphics card.
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, options) {
        if (!/webgl/.test(kind)) return get.call(this, kind, options);
        return live ? get.call(this, kind, { ...options, preserveDrawingBuffer: true, failIfMajorPerformanceCaveat: false }) : null;
      };
      if (live) Object.defineProperty(navigator, "hardwareConcurrency", { value: 12 });
      // While blind, scenes move on without drawing, so time passes quickly.
      for (const name of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced", "blitFramebuffer"]) {
        const draw = WebGL2RenderingContext.prototype[name];
        WebGL2RenderingContext.prototype[name] = function (...values) {
          if (!window.__blind) return draw.apply(this, values);
        };
      }
      const request = window.requestAnimationFrame.bind(window);
      const [now, date] = [performance.now(), Date.now()];
      let count = 0;
      const beat = () => {
        count += 1;
        request(beat);
      };
      request(beat);
      performance.now = () => now + count * step;
      Date.now = () => Math.round(date + count * step);
      window.requestAnimationFrame = (call) => request(() => call(performance.now()));
      window.__frames = () => count;
    },
    { live, step },
  );
  return { browser, context, page, problems };
}

/** Lets some frames pass. Blind ones are not drawn. */
export const frames = (page, count, blind = false) =>
  page.evaluate(
    ({ count, blind }) =>
      new Promise((done) => {
        window.__blind = blind;
        const end = window.__frames() + count;
        const look = () => {
          if (window.__frames() < end) return requestAnimationFrame(look);
          window.__blind = false;
          done();
        };
        look();
      }),
    { count, blind },
  );
