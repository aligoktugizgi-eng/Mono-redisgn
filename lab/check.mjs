// Opens every example in a browser, says which ones run, and leaves a picture of each in results/.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { chrome, software } from "./chrome.mjs";
import { examples, serve } from "./serve.mjs";

mkdirSync("results", { recursive: true });
const bench = await serve();
const browser = await chromium.launch({ executablePath: chrome, args: software });
let bad = 0;
const todo = [...examples];

async function visitor() {
  for (let name; (name = todo.shift()); ) {
    const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
    const problems = new Set();
    page.on("pageerror", ({ message }) => problems.add(message.slice(0, 200)));
    await page.goto(`http://localhost:3222/lab/?example=${name}`);
    await page.locator("#stage > *").first().waitFor({ timeout: 20000 }).catch(() => problems.add("nothing appeared"));
    await page.waitForTimeout(4500);
    const picture = await page.screenshot({ path: `results/${name}.png` });
    // An empty dark page compresses to almost nothing.
    if (picture.length < 6000) problems.add("the page stayed empty");
    if (problems.size) bad += 1;
    console.log(problems.size ? "FAILS" : "works", name, ...problems);
    await page.close();
  }
}
await Promise.all([visitor(), visitor(), visitor()]);
await browser.close();
await bench.dispose();
process.exit(bad ? 1 : 0);
