// Loading, accessibility, best practice and search: npm run lighthouse, or npm run lighthouse /ar/ phone
// The number for loading only means something on a computer with a graphics card.
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import lighthouse, { desktopConfig } from "lighthouse";
import { base, chrome, software } from "./chrome.mjs";

const [path = "/en/", kind = "laptop"] = process.argv.slice(2);
const port = 9333;
const browser = spawn(chrome, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "lighthouse-"))}`, ...software, "about:blank"], { stdio: "ignore" });
for (let i = 0; i < 40 && !(await fetch(`http://127.0.0.1:${port}/json/version`).catch(() => null)); i += 1) await wait(250);

const { lhr } = await lighthouse(base + path, { port, output: "json" }, kind === "phone" ? undefined : desktopConfig);
console.log(path, kind, Object.values(lhr.categories).map(({ title, score }) => `${title} ${Math.round(score * 100)}`).join(", "));
for (const { title, score, scoreDisplayMode, displayValue } of Object.values(lhr.audits)) {
  if (score !== null && score < 0.9 && !["informative", "notApplicable", "manual"].includes(scoreDisplayMode)) console.log(`   ${title}${displayValue ? `: ${displayValue}` : ""}`);
}
browser.kill();
process.exit();
