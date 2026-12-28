// Walks once down a page as a visitor does and says for every section how many pictures came late and what held them up.
// Then it goes back and takes a picture of each section at rest. Meant for a computer with a graphics card.
//
//   node walk.mjs --serve                        the finished site, /en/, 1920x1080
//   node walk.mjs --serve --page /en/about/ --size 1440x900 --density 2
//
//   --out   folder for the pictures, tests/results/walk if left out. --only pictures or --only movement for half of it.
//   --by 110: pixels per turn of the wheel. --pause 90: milliseconds between two turns.
//   --window: in a real window, at the pace of this screen. --rounds 2: down the page twice, the second time with everything known.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { option, start, trace, wait } from "./chrome.mjs";

const out = option("out", "tests/results/walk");
const only = option("only", "");
const [by, pause] = [Number(option("by", "110")), Number(option("pause", "90"))];
const browser = await start();
const { width, height, send, run, mouse, go, visit, close } = browser;

/** The parts of the page from top to bottom, with where they are now. */
const parts = () =>
  run(`[...document.querySelectorAll("main section, footer")].filter((part) => !part.parentElement.closest("section") && part.offsetHeight > 60).map((part, i) => {
    const title = part.id || part.getAttribute("aria-labelledby") || part.querySelector("h1, h2, h3")?.textContent || part.tagName;
    const { top, height } = part.getBoundingClientRect();
    return { name: (i + 1 + "-" + title.trim().toLowerCase().replace(/[^\\p{L}\\p{N}]+/gu, "-").slice(0, 26)).replace(/-$/, ""), top: top + scrollY, tall: height };
  })`);
const canvases = () =>
  run(`[...document.querySelectorAll("canvas")].filter((c) => { const b = c.getBoundingClientRect(); return b.width > 20 && b.bottom > 0 && b.top < innerHeight; }).map((c) => c.width + "x" + c.height + ", " + (c.width / c.clientWidth).toFixed(2) + " per pixel of the page").join(" and ")`);

try {
  await visit(option("page", "/en/"));
  await wait(6000);
  console.log(await run(`(() => { const gl = document.createElement("canvas").getContext("webgl2"); const info = gl?.getExtension("WEBGL_debug_renderer_info"); return gl ? gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : "no 3D"; })()`));

  for (let round = 1; only !== "pictures" && round <= Number(option("rounds", "1")); round += 1) {
    if (round > 1) {
      console.log(`\nRound ${round}`);
      await run("scrollTo({ top: 0, behavior: 'instant' })");
      await send("Page.reload");
      await wait(6000);
    }
    const all = await parts();
    for (const [i, { name }] of all.entries()) {
      const { result, events, spans, names } = await trace(browser, async () => {
        // The marks tie the page's own clock to that of the recording. Any one of them will do.
        await run(`(() => { const tell = () => performance.mark("walk " + performance.now()); tell(); window.__zero = performance.now(); window.__t = []; window.__s = []; window.__on = true; let was = ""; (function f(t) { if (__t.push(performance.now()) % 20 === 0) tell(); const all = [...document.querySelectorAll("canvas")].map((c) => c.width + "x" + c.height).join(" "); if (was && all !== was) __s.push({ at: performance.now(), what: was + " > " + all }); was = all; if (__on) requestAnimationFrame(f); })(); })()`);
        // Until the next section fills the window. The last one ends with the page.
        for (let turn = 0; turn < 90; turn += 1) {
          const { at, end } = await run(`({ at: scrollY, end: document.documentElement.scrollHeight - innerHeight })`);
          const next = (await parts())[i + 1];
          if (at >= end - 2 || (next && at >= next.top - 40)) break;
          await mouse("mouseWheel", width / 2, Math.min(height / 2, 400), { deltaX: 0, deltaY: by });
          await wait(pause);
        }
        await wait(500);
        const sizes = await canvases();
        return { sizes, ...(await run(`(() => { window.__on = false; return { zero: __zero, times: __t, grown: __s }; })()`)) };
      });
      const { zero, times, sizes, grown } = result;
      const mark = events.find(({ name, cat }) => /^walk \d/.test(name) && /user_timing/.test(cat));
      const micro = (now) => mark.ts + (now - Number(mark.name.slice(5))) * 1000;
      const gaps = times.slice(1).map((time, k) => ({ from: times[k], to: time, long: time - times[k] }));
      const usual = [...gaps].sort((a, b) => a.long - b.long)[Math.floor(gaps.length / 2)]?.long ?? 0;
      const late = gaps.filter(({ long }) => long > usual * 1.6);
      const lost = late.reduce((sum, { long }) => sum + long / usual - 1, 0);
      console.log(`\n${name.padEnd(30)} ${gaps.length} pictures, one every ${usual.toFixed(1)} ms | late: ${late.length}, missing: ${Math.round(lost)} (${((100 * lost) / (gaps.length + lost)).toFixed(1)}%), longest wait ${Math.max(0, ...gaps.map(({ long }) => long)).toFixed(0)} ms${sizes ? ` | ${sizes}` : ""}`);
      for (const { from, to, long } of late.sort((a, b) => b.long - a.long).slice(0, 4)) {
        console.log(`  ${long.toFixed(0)} ms at ${Math.round(from - zero)}: ${(mark ? causes(spans, names, micro(from), micro(to)) : "not recorded") || "nothing long"}`);
      }
      // A canvas of another size means new memory on the graphics card, and that can cost a picture.
      for (const { at, what } of grown) console.log(`  canvases changed at ${Math.round(at - zero)}: ${what}`);
    }
  }

  if (only !== "movement") {
    mkdirSync(out, { recursive: true });
    for (const [i, { name }] of (await parts()).entries()) {
      const { top, tall } = (await parts())[i];
      // What stands still in the window for longer than its own height is a film. Look at three moments of it.
      const moments = tall > height * 2.2 ? [0.12, 0.5, 0.88].map((share) => top + (tall - height) * share) : [top + Math.max(0, Math.min(tall - height, tall / 2 - height / 2))];
      for (const [k, moment] of moments.entries()) {
        await go(moment);
        await wait(1500);
        const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 93 });
        writeFileSync(join(out, `${name}${moments.length > 1 ? `-${k + 1}` : ""}.jpg`), Buffer.from(data, "base64"));
        const sizes = await canvases();
        if (sizes) console.log(`${name} ${k + 1}: ${sizes}`);
      }
    }
    console.log(`Pictures are in ${out}`);
  }
} finally {
  await close();
}
process.exit(0);

/** What each thread did between two moments, without counting anything twice. */
function causes(spans, names, from, to) {
  const threads = new Map();
  for (const span of spans) {
    if (!span.dur || span.ts > to || span.ts + span.dur < from) continue;
    threads.set(span.thread, [...(threads.get(span.thread) ?? []), span]);
  }
  const found = [];
  for (const [thread, own] of threads) {
    own.sort((a, b) => a.ts - b.ts || b.dur - a.dur);
    const sums = new Map();
    const stack = [];
    const inside = ({ ts, dur }) => Math.max(0, Math.min(ts + dur, to) - Math.max(ts, from));
    const add = (span, time) => {
      const { name, args } = span;
      const told = /RunTask|Run$/.test(name) ? args?.src_func || args?.src_file || name : name;
      sums.set(told, (sums.get(told) ?? 0) + time);
    };
    for (const span of own) {
      while (stack.length && stack.at(-1).ts + stack.at(-1).dur <= span.ts) stack.pop();
      add(span, inside(span));
      if (stack.length) add(stack.at(-1), -inside(span));
      stack.push(span);
    }
    const [process] = thread.split("/");
    for (const [name, time] of sums) if (time > 3500) found.push({ time, text: `${name} ${(time / 1000).toFixed(0)} ms (${names.get(thread) ?? thread}, ${names.get(process) ?? "?"})` });
  }
  return found.sort((a, b) => b.time - a.time).slice(0, 7).map(({ text }) => text).join("; ");
}
