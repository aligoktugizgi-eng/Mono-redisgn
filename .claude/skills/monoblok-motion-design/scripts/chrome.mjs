// What speed.mjs, why.mjs and walk.mjs share: this computer's own Chrome or Edge with its graphics card, driven without extra packages.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

export { wait };

export const option = (name, value) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : value);

const until = async (what, look) => {
  for (let i = 0; i < 80; i += 1) {
    const answer = await look().catch(() => null);
    if (answer) return answer;
    await wait(250);
  }
  throw new Error(`${what} did not start`);
};

/**
 * Opens an empty window as a first visitor has it, with nothing cached. `free` takes the browser's limits away, so that it
 * draws as fast as it can. With --serve the finished site is started for the time of the test, otherwise BASE says where it runs.
 */
export async function start({ free = false } = {}) {
  const [width, height] = option("size", "1920x1080").split("x").map(Number);
  const density = Number(option("density", "1"));
  const serve = process.argv.includes("--serve");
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
  // --window: a real window on this screen, at the pace of this screen.
  const flags = [
    ...(process.argv.includes("--window")
      ? // Windows stops drawing what another window covers, and the measurement would stand still.
        ["--window-position=0,0", "--no-default-browser-check", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-features=CalculateNativeWinOcclusion"]
      : ["--headless=new"]),
    "--remote-debugging-port=9771",
    `--user-data-dir=${profile}`,
    "--no-first-run",
    `--window-size=${width},${height}`,
    ...(free ? ["--disable-frame-rate-limit", "--disable-gpu-vsync"] : []),
    ...(process.platform === "linux" ? ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : []),
  ];
  const browser = spawn(chrome, [...flags, "about:blank"], { stdio: "ignore" });
  const close = async () => {
    browser.kill();
    if (site) site.kill();
    await wait(800);
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  };

  try {
    await until("The site", async () => (await fetch(`${base}/en/`)).ok);
    const { webSocketDebuggerUrl } = await until("The browser", async () => (await fetch("http://127.0.0.1:9771/json/version")).json());
    const socket = new WebSocket(webSocketDebuggerUrl);
    await new Promise((open) => (socket.onopen = open));
    const waiting = new Map();
    const listeners = new Map();
    let count = 0;
    socket.onmessage = ({ data }) => {
      const { id, method, params, result, error } = JSON.parse(data);
      if (method) listeners.get(method)?.(params);
      waiting.get(id)?.(result ?? { error });
      waiting.delete(id);
    };
    let sessionId;
    const send = (method, params = {}, whole = false) =>
      new Promise((done) => {
        waiting.set((count += 1), done);
        socket.send(JSON.stringify({ id: count, method, params, ...(whole ? {} : { sessionId }) }));
      });
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
    // A real window has the size and the pixels of its screen.
    if (!process.argv.includes("--window")) await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: density, mobile: false });
    await send("Page.enable");

    const run = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.value;
    const mouse = (type, x, y, more = {}) => send("Input.dispatchMouseEvent", { type, x, y, ...more });
    return {
      width,
      height,
      density,
      send,
      run,
      mouse,
      on: (method, listener) => listeners.set(method, listener),
      visit: (path) => send("Page.navigate", { url: base + path }),
      wheel: async (steps, by, pause = 110) => {
        for (let i = 0; i < steps; i += 1) {
          await mouse("mouseWheel", width / 2, height / 2, { deltaX: 0, deltaY: by });
          await wait(pause);
        }
      },
      place: (selector) =>
        run(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; const b = e.getBoundingClientRect(); return { top: b.top + scrollY, tall: b.height, left: b.left, wide: b.width }; })()`),
      go: async (top) => {
        await run(`scrollTo({ top: ${Math.max(0, top)}, behavior: "instant" })`);
        await wait(2500);
      },
      close: async () => {
        socket.close();
        await close();
      },
    };
  } catch (problem) {
    await close();
    throw problem;
  }
}

/**
 * Records what every part of the browser does while `act` runs. Resolves with all spans of time, each with its thread, and
 * with the names of the threads. Times are in microseconds.
 */
export async function trace({ send, on }, act) {
  const events = [];
  on("Tracing.dataCollected", ({ value }) => value.forEach((event) => events.push(event)));
  const done = new Promise((ready) => on("Tracing.tracingComplete", ready));
  const kinds = ["toplevel", "devtools.timeline", "blink.user_timing", "gpu", "gpu.angle"];
  await send("Tracing.start", { transferMode: "ReportEvents", traceConfig: { recordMode: "recordAsMuchAsPossible", includedCategories: kinds } }, true);
  const result = await act();
  await send("Tracing.end", {}, true);
  await done;

  const names = new Map();
  for (const { ph, name, pid, tid, args } of events) if (ph === "M" && /_name$/.test(name)) names.set(name === "process_name" ? `${pid}` : `${pid}/${tid}`, args.name);
  // Begin and end come as two events. Put them together.
  const open = new Map();
  const spans = [];
  for (const event of events.filter(({ ph }) => "XBE".includes(ph)).sort((a, b) => a.ts - b.ts)) {
    const thread = `${event.pid}/${event.tid}`;
    if (event.ph === "X") spans.push({ ...event, thread });
    else if (event.ph === "B") open.set(thread, [...(open.get(thread) ?? []), { ...event, thread }]);
    else {
      const begun = open.get(thread)?.pop();
      if (begun) spans.push({ ...begun, dur: event.ts - begun.ts });
    }
  }
  return { result, events, spans, names };
}
