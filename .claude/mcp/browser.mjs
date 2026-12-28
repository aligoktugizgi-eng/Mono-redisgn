// Starts a browser server for Claude with the browser this computer has:
//   node .claude/mcp/browser.mjs playwright
//   node .claude/mcp/browser.mjs chrome-devtools
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

// On Windows and Mac both servers find the installed Chrome by themselves. A cloud session has to be told.
const linux = process.platform === "linux";
const chrome = process.env.CHROME_PATH || (linux && ["/opt/pw-browsers/chromium", "/usr/bin/google-chrome"].find(existsSync)) || "";
// Chrome refuses its own sandbox when it runs as root, which only happens inside a container.
const root = process.getuid?.() === 0;

const servers = {
  playwright: [
    "@playwright/mcp@0.0.88",
    "--headless",
    "--isolated",
    ...(chrome ? [`--executable-path=${chrome}`] : []),
    ...(root ? ["--no-sandbox"] : []),
  ],
  "chrome-devtools": [
    "chrome-devtools-mcp@1.17.0",
    "--headless",
    "--isolated",
    "--no-usage-statistics",
    "--no-performance-crux",
    ...(chrome ? [`--executablePath=${chrome}`] : []),
    ...(root ? ["--chromeArg=--no-sandbox"] : []),
  ],
};

const name = process.argv[2];
if (!servers[name]) {
  console.error(`Unknown server "${name}". Known: ${Object.keys(servers).join(", ")}`);
  process.exit(1);
}

const windows = process.platform === "win32";
const args = ["-y", ...servers[name]].map((arg) => (windows && arg.includes(" ") ? `"${arg}"` : arg));
const server = spawn("npx", args, { stdio: "inherit", shell: windows });
server.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill(signal));
