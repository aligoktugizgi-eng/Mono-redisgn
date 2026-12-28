import { existsSync } from "node:fs";

/** Where this computer's browser is, for tools that cannot find it themselves. */
export const chrome = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((path) => path && existsSync(path));
if (!chrome) throw new Error("No Chrome or Edge found. Set CHROME_PATH.");

/** Without a graphics card 3D is drawn by the processor, which a browser only does when told. */
export const software = process.platform === "linux" ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] : [];

/** The site to look at: BASE, or the usual address of `npm start`. */
export const base = process.env.BASE ?? "http://localhost:3000";
