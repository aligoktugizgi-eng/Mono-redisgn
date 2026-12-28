// Hallmark's page checker as a second opinion: npm run hallmark, or npm run hallmark /ar/
// It only reports. What it says about colours, fonts and layout does not count here, because DESIGN.md locks them.
import { spawnSync } from "node:child_process";
import { base, chrome } from "./chrome.mjs";

const [path = "/en/"] = process.argv.slice(2);
const { status } = spawnSync(process.execPath, ["../.claude/skills/hallmark/scripts/sloplint.mjs", "../src/app/globals.css", "--render", "--url", base + path], {
  stdio: "inherit",
  env: { ...process.env, CHROME_PATH: chrome },
});
process.exit(status ?? 1);
