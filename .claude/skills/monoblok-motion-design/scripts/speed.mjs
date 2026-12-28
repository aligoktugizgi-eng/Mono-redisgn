// Measures how long this computer needs for one picture of each 3D scene, on its own graphics card.
// Meant for a computer with a graphics card. Without one the numbers say nothing about visitors.
//
//   node speed.mjs --serve                      builds nothing: starts the finished site, measures, stops it again
//   BASE=http://localhost:3000 node speed.mjs   measures a site that is already running
//
//   --page  which page, /en/ if left out. --size 1920x1080. --density 1: pixels per CSS pixel, 2 as on a tablet.
//   --out   folder for a picture of each scene as this graphics card draws it.
//   CHROME_PATH says where Chrome or Edge is, if it is not in the usual place.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { option, start, wait } from "./chrome.mjs";

const out = option("out", "");
// Without the limits a browser draws as fast as it can, so the time between two pictures is what one costs.
const { width, height, density, send, run, mouse, wheel, place, go, visit, close } = await start({ free: true });

try {
  // Scenes only draw when something moves. Marking each drawn picture keeps the empty ones out of the count.
  // Its clock runs on the graphics card from the first thing a scene draws until its code hands back.
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `window.__cards = [];
    for (const name of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
      const draw = WebGL2RenderingContext.prototype[name];
      WebGL2RenderingContext.prototype[name] = function (...values) {
        window.__drew = true;
        this.__clock ??= this.getExtension("EXT_disjoint_timer_query_webgl2");
        if (this.__clock && window.__on && !this.__runs) {
          const query = this.createQuery();
          this.beginQuery(this.__clock.TIME_ELAPSED_EXT, query);
          this.__runs = true;
          queueMicrotask(() => {
            this.endQuery(this.__clock.TIME_ELAPSED_EXT);
            this.__runs = false;
            __cards.push([this, query]);
          });
        }
        return draw.apply(this, values);
      };
    }`,
  });
  await visit(option("page", "/en/"));
  await wait(4500);
  console.log(
    await run(`(() => { const gl = document.createElement("canvas").getContext("webgl2"); const info = gl?.getExtension("WEBGL_debug_renderer_info"); return gl ? gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : "no WebGL"; })()`),
  );

  const watch = async (name, selector, act) => {
    await run(`window.__t = []; window.__cards = []; window.__on = true; window.__drew = false; (function f() { __t.push([performance.now(), __drew]); __drew = false; if (__on) requestAnimationFrame(f); })()`);
    await act();
    const { times, canvas } = await run(
      `(() => { window.__on = false; const c = document.querySelector(${JSON.stringify(`${selector} canvas`)}); return { times: __t, canvas: c && [c.width, c.height, c.clientWidth] }; })()`,
    );
    await wait(400);
    const card = await run(`__cards.map(([gl, query]) => gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE) ? gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6 : 0).filter(Boolean).sort((a, b) => a - b)`);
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
        (card?.length ? ` | graphics card ${card[Math.floor(card.length / 2)].toFixed(2)} ms, slowest 1% ${card[Math.floor(card.length * 0.99)].toFixed(2)} ms` : "") +
        (canvas ? ` | drawn at ${canvas[0]}x${canvas[1]}, ${Math.round((100 * canvas[0]) / canvas[2] / density)}% of full` : ""),
    );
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
} finally {
  await close();
}
process.exit(0);
