// Presses, drags and turns everything that is live 3D, as a visitor does, and says what does not answer.
// Needs a computer with a graphics card. Without one the site rightly shows its still pictures.
//
//   node hands.mjs --serve                      starts the finished site, tries it and stops it again
//   BASE=http://localhost:3000 node hands.mjs   tries a site that is already running. --only viewer, plan or films for a part
import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";

const has = (name) => process.argv.includes(`--${name}`);
const only = has("only") ? process.argv[process.argv.indexOf("--only") + 1] : "";
const site = has("serve") && spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3198"], { stdio: "ignore" });
const base = site ? "http://localhost:3198" : (process.env.BASE ?? "http://localhost:3000");
const faults = [];
const say = (well, ...words) => {
  console.log(well ? "  ok   " : "  FAULT", ...words);
  if (!well) faults.push(words.join(" "));
};

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_BROWSERS_PATH ? undefined : "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
/** Ways of looking at the site: a wide window by mouse, and a phone by finger. */
const visitors = {
  mouse: { viewport: { width: 1523, height: 785 } },
  finger: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
};
const center = (page, selector) => page.locator(selector).first().evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));

async function viewer(page, finger) {
  await page.goto(`${base}/en/`);
  await page.evaluate(() => scrollTo(0, 400));
  await center(page, "[data-floor-panel]");
  await page.waitForSelector("[data-floor-3d=live]", { timeout: 30_000 });
  await page.waitForTimeout(3500);
  const all = page.locator("#floor-system button");
  const chosen = () =>
    page.evaluate(() => {
      const on = [...document.querySelectorAll("#floor-system button[aria-pressed=true]")].map((button) => button.textContent.trim().slice(0, 26));
      return `${on.join(" + ")} | ${document.querySelector("#floor-system [role=slider]").getAttribute("aria-valuenow")}`;
    });
  const press = (target) => (finger ? target.tap({ timeout: 5000 }) : target.click({ timeout: 5000 }));
  for (let i = 0; i < (await all.count()); i += 1) {
    const button = all.nth(i);
    if (!(await button.isVisible()) || (await button.isDisabled())) continue;
    const name = await button.evaluate((element) => (element.getAttribute("aria-label") || element.textContent).trim().slice(0, 30));
    const [before, toggles] = [await chosen(), await button.getAttribute("aria-pressed")];
    const problem = await press(button).then(() => "", (error) => error.message.split("\n")[0]);
    await page.waitForTimeout(900);
    const fine = !problem && (toggles === null || toggles === "true" || (await chosen()) !== before);
    say(fine, `viewer: ${name}`, problem, toggles === null ? "" : `-> ${await chosen()}`);
  }
  const box = await page.locator("[data-floor-3d]").boundingBox();
  const seen = new Set();
  for (const y of [0.22, 0.42, 0.56, 0.74]) {
    const [x, at] = [box.x + box.width * 0.5, box.y + box.height * y];
    await (finger ? page.touchscreen.tap(x, at) : page.mouse.click(x, at));
    await page.waitForTimeout(1600);
    seen.add(await chosen());
  }
  say(seen.size > 1, `viewer: pressing the model chooses layers, ${seen.size} different ones`);
  const slider = page.locator("#floor-system [role=slider]");
  const gap = Number(await slider.getAttribute("aria-valuenow"));
  await slider.focus();
  for (let i = 0; i < 3; i += 1) await page.keyboard.press(gap > 50 ? "ArrowDown" : "ArrowUp");
  await page.waitForTimeout(900);
  say(Number(await slider.getAttribute("aria-valuenow")) !== gap, "viewer: the slider parts the layers", gap, "->", await slider.getAttribute("aria-valuenow"));
}

async function plan(page, finger) {
  await page.goto(`${base}/en/references/`);
  await page.evaluate(() => scrollTo(0, 400));
  await page.locator("#plan").evaluate((title) => title.closest("section").scrollIntoView({ block: "center", behavior: "instant" }));
  const surface = page.locator("[data-film-surface]");
  await surface.waitFor({ timeout: 30_000 });
  await page.waitForTimeout(600);
  const sheet = page.locator("dialog.side-sheet");
  const isOpen = () => sheet.evaluate((dialog) => dialog.open);
  const names = new Set();
  // The first press comes early, while the floor is still being laid.
  for (const [x, y] of [[0.5, 0.62], [0.4, 0.66], [0.62, 0.58], [0.46, 0.72], [0.55, 0.52]]) {
    const box = await surface.boundingBox();
    const [left, top] = [box.x + box.width * x, box.y + box.height * y];
    await (finger ? page.touchscreen.tap(left, top) : page.mouse.click(left, top));
    await page.waitForTimeout(900);
    const opened = await isOpen();
    const name = opened ? await page.locator("#project-name").textContent() : "";
    names.add(name);
    say(opened, "plan: one press opens", name);
    if (!opened) continue;
    const close = sheet.getByRole("button").first();
    await (finger ? close.tap() : close.click());
    await page.waitForTimeout(600);
    say(!(await isOpen()), "plan: the button closes it");
  }
  say(names.size > 2, `plan: ${names.size} different projects`);
  if (finger) return;
  const box = await surface.boundingBox();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.6);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.6, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(700);
  say(!(await isOpen()), "plan: turning it opens nothing");
}

async function films(page, finger) {
  for (const path of ["/en/expertise/", "/en/expertise/industrial-floor-coating/"]) {
    await page.goto(base + path);
    const stops = page.locator("nav a[data-glide]");
    // Down to the film first, like a visitor. A press in the same moment as a jump would mislead the scrolling.
    await page.evaluate(() => scrollTo(0, document.querySelector("[data-scene]").getBoundingClientRect().top + scrollY));
    await page.waitForTimeout(2500);
    const count = await stops.count();
    for (let i = 0; i < count; i += 1) {
      const target = await stops.nth(i).getAttribute("href");
      await (finger ? stops.nth(i).tap({ timeout: 5000 }) : stops.nth(i).click({ timeout: 5000 })).catch((error) => say(false, `film ${path}: stop ${target}`, error.message.split("\n")[0]));
      await page.waitForTimeout(2200);
      const words = await page.evaluate((id) => Number(getComputedStyle(document.querySelector(`${id} .scene-text`) ?? document.body).opacity), target);
      say(words > 0.6, `film ${path}: stop ${target} shows its words`, words);
    }
  }
}

try {
  if (site) for (let i = 0; i < 40 && !(await fetch(`${base}/en/`).catch(() => null)); i += 1) await new Promise((done) => setTimeout(done, 300));
  for (const [who, settings] of Object.entries(visitors)) {
    for (const part of [viewer, plan, films].filter(({ name }) => !only || name === only)) {
      console.log(`\n${part.name}, by ${who}`);
      const page = await (await browser.newContext(settings)).newPage();
      page.on("pageerror", ({ message }) => say(false, "script:", message));
      await part(page, who === "finger").catch((error) => say(false, `${part.name} by ${who}:`, error.message.split("\n")[0]));
      await page.context().close();
    }
  }
  console.log(faults.length ? `\n${faults.length} faults` : "\nEverything answers.");
} finally {
  await browser.close();
  site?.kill?.();
}
