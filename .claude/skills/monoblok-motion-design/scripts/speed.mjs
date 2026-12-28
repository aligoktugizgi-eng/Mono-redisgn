// Measures how long this computer needs for one picture of each 3D scene, on its own graphics card.
// Meant for a computer with a graphics card. Without one the numbers say nothing about visitors.
//
//   node speed.mjs --serve                      builds nothing: starts the finished site, measures, stops it again
//   BASE=http://localhost:3000 node speed.mjs   measures a site that is already running
//
//   --page  which page, /en/ if left out. --size 1920x1080. --density 1: pixels per CSS pixel, 2 as on a tablet.
//   --out   folder for a picture of each scene as this graphics card draws it.
//   CHROME_PATH says where Chrome or Edge is, if it is not in the usual place.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const option = (name, value) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : value);
const [width, height] = option("size", "1920x1080").split("x").map(Number);
const density = Number(option("density", "1"));
const serve = process.argv.includes("--serve");
const out = option("out", "");
const base = serve ? "http://localhost:3197" : (process.env.BASE ?? "http://localhost:3000");
const chrome = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/opt/pw-browsers/chromium",
  "/usr/bin/google-chrome",
].find((path) => path && existsSync(path));
if (!chrome) throw new Error("No Chrome or Edge found. Set CHROME_PATH.");

const site = serve && spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3197"], { stdio: "ignore" });
const profile = mkdtempSync(join(tmpdir(), "monoblok-speed-"));
const extra = process.platform === "linux" ? ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : [];
const browser = spawn(
  chrome,
  // Without the limits a browser draws as fast as it can, so the time between two pictures is what one costs.
  ["--headless=new", "--remote-debugging-port=9771", `--user-data-dir=${profile}`, "--no-first-run", "--disable-frame-rate-limit", "--disable-gpu-vsync", `--window-size=${width},${height}`, ...extra, "about:blank"],
  { stdio: "ignore" },
);

const until = async (what, look) => {
  for (let i = 0; i < 80; i += 1) {
    const answer = await look().catch(() => null);
    if (answer) return answer;
    await wait(250);
  }
  throw new Error(`${what} did not start`);
};

try {
  await until("The site", async () => (await fetch(`${base}/en/`)).ok);
  const { webSocketDebuggerUrl } = await until("The browser", async () => (await fetch("http://127.0.0.1:9771/json/version")).json());
  const socket = new WebSocket(webSocketDebuggerUrl);
  await new Promise((open) => (socket.onopen = open));
  const waiting = new Map();
  let count = 0;
  socket.onmessage = ({ data }) => {
    const { id, result, error } = JSON.parse(data);
    waiting.get(id)?.(result ?? { error });
  };
  let sessionId;
  const send = (method, params = {}) =>
    new Promise((done) => {
      waiting.set((count += 1), done);
      socket.send(JSON.stringify({ id: count, method, params, sessionId }));
    });
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
  const run = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.value;
  const mouse = (type, x, y, more = {}) => send("Input.dispatchMouseEvent", { type, x, y, ...more });

  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: density, mobile: false });
  await send("Page.enable");
  // Scenes only draw when something moves. Marking each drawn picture keeps the empty ones out of the count.
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `for (const name of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
      const draw = WebGL2RenderingContext.prototype[name];
      WebGL2RenderingContext.prototype[name] = function (...values) { window.__drew = true; return draw.apply(this, values); };
    }`,
  });
  await send("Page.navigate", { url: base + option("page", "/en/") });
  await wait(4500);
  console.log(
    await run(`(() => { const gl = document.createElement("canvas").getContext("webgl2"); const info = gl?.getExtension("WEBGL_debug_renderer_info"); return gl ? gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : "no WebGL"; })()`),
  );

  const place = (selector) =>
    run(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; const b = e.getBoundingClientRect(); return { top: b.top + scrollY, tall: b.height, left: b.left, wide: b.width }; })()`);
  const go = async (top) => {
    await run(`scrollTo({ top: ${Math.max(0, top)}, behavior: "instant" })`);
    await wait(2500);
  };
  const watch = async (name, selector, act) => {
    await run(`window.__t = []; window.__on = true; window.__drew = false; (function f() { __t.push([performance.now(), __drew]); __drew = false; if (__on) requestAnimationFrame(f); })()`);
    await act();
    const { times, canvas } = await run(
      `(() => { window.__on = false; const c = document.querySelector(${JSON.stringify(`${selector} canvas`)}); return { times: __t, canvas: c && [c.width, c.height, c.clientWidth] }; })()`,
    );
    if (out) {
      const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 90 });
      mkdirSync(out, { recursive: true });
      writeFileSync(join(out, `${name.toLowerCase().replace(/[^a-z]+/g, "-")}.jpg`), Buffer.from(data, "base64"));
    }
    const gaps = times
      .slice(1)
      .map(([time, drawn], i) => drawn && time - times[i][0])
      .filter(Boolean)
      .sort((a, b) => a - b);
    if (!gaps.length) return console.log(`${name.padEnd(30)} nothing was drawn`);
    const at = (share) => gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * share))];
    const mean = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
    console.log(
      `${name.padEnd(30)} ${String(Math.round(1000 / mean)).padStart(5)} pictures/s | middle ${at(0.5).toFixed(1)} ms, slowest 1% ${at(0.99).toFixed(1)} ms, worst ${gaps.at(-1).toFixed(1)} ms | over 16.7 ms: ${gaps.filter((gap) => gap > 16.7).length} of ${gaps.length} drawn` +
        (canvas ? ` | drawn at ${canvas[0]}x${canvas[1]}, ${Math.round((100 * canvas[0]) / canvas[2] / density)}% of full` : ""),
    );
  };
  const wheel = async (steps, by) => {
    for (let i = 0; i < steps; i += 1) {
      await mouse("mouseWheel", width / 2, height / 2, { deltaX: 0, deltaY: by });
      await wait(110);
    }
  };

  await go(0);
  await watch("Hall, at rest", "main", () => wait(3000));
  await watch("Hall, scrolling away", "main", () => wheel(14, 90));
  const floor = await place("[data-floor-3d]");
  if (floor) {
    await go(floor.top + floor.tall / 2 - height / 2);
    await wait(4000);
    const y = Math.min(height - 60, height / 2);
    const x = floor.left + floor.wide / 2;
    await watch("Floor viewer, being turned", "[data-floor-3d]", async () => {
      await mouse("mousePressed", x, y, { button: "left", buttons: 1, clickCount: 1 });
      for (let i = 0; i < 90; i += 1) {
        await mouse("mouseMoved", x + Math.sin(i / 14) * floor.wide * 0.3, y, { button: "left", buttons: 1 });
        await wait(30);
      }
      await mouse("mouseReleased", x, y, { button: "left", clickCount: 1 });
    });
  }
  const areas = await place("#areas");
  if (areas) {
    await go(areas.top - height * 0.3);
    await watch("Cut-open building, scrolling", "#areas", () => wheel(45, 110));
  }
  await go(0);
  await watch("Whole page, scrolling", "main", async () => {
    const tall = await run("document.documentElement.scrollHeight");
    await wheel(Math.min(120, Math.ceil(tall / 260)), 260);
  });
  socket.close();
} finally {
  browser.kill();
  if (site) site.kill();
  await wait(800);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
process.exit(0);
