// Takes one 3D picture of the site apart with Spector.js: what is drawn, in which order, with how many commands.
//   npm run frame                                          the floor viewer on /en/
//   npm run frame -- /en/references/ "[data-plan]"         another page and place
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { base, chrome, software } from "./chrome.mjs";

const [path = "/en/", place = "#floor-system"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: chrome, args: software });
const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
await page.goto(base + path);
await page.waitForTimeout(1200);
await page.locator(place).first().evaluate((element) => element.scrollIntoView({ block: "center" }));
const canvas = page.locator(`${place} canvas`).first();
await canvas.waitFor({ timeout: 25000 });
await page.waitForTimeout(5000);
await page.addScriptTag({ content: readFileSync(new URL("node_modules/spectorjs/dist/spector.bundle.js", import.meta.url), "utf8") });

const capture = await canvas.evaluate(
  (canvas) =>
    new Promise((done) => {
      const spector = new SPECTOR.Spector();
      spector.onCapture.add((all) => done({ commands: all.commands.map(({ name, text }) => ({ name, text })), size: `${canvas.width}x${canvas.height}` }));
      spector.captureCanvas(canvas, 0, false, false);
      // The scenes rest when nothing moves. A pointer passing over wakes them.
      const { x, y, width, height } = canvas.getBoundingClientRect();
      let step = 0;
      const pass = setInterval(() => {
        step += 1;
        canvas.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: x + width * (0.3 + step * 0.004), clientY: y + height / 2, pointerType: "mouse" }));
        if (step > 100) clearInterval(pass);
      }, 100);
      setTimeout(() => done(null), 20000);
    }),
);
await browser.close();
if (!capture) throw new Error("No picture was drawn in 20 seconds");

mkdirSync("results", { recursive: true });
writeFileSync("results/frame.txt", capture.commands.map(({ text, name }) => text ?? name).join("\n"));
const count = (test) => capture.commands.filter(({ name }) => test.test(name)).length;
console.log(`${capture.size}: ${capture.commands.length} commands, ${count(/^draw/)} draws, ${count(/^useProgram/)} changes of shader, ${count(/^bindFramebuffer/)} changes of target`);
console.log("The whole list: lab/results/frame.txt");
