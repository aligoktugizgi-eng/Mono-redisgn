// Says what the browser was doing in the slowest moments: which code ran, what the graphics process did, which shaders were built.
// Meant for a computer with a graphics card, after speed.mjs has shown a slow moment.
//
//   node why.mjs --serve                              the first scroll away from the top of /en/, as a first visitor
//   node why.mjs --serve --at "#areas" --steps 45     scrolling through a section
//
//   --page /en/  --at selector  --steps 14: turns of the wheel  --by 90: pixels each  --over 25: only what took longer, in ms
import { option, start, wait } from "./chrome.mjs";

const over = Number(option("over", "25"));
const { height, send, on, run, wheel, place, go, visit, close } = await start();

try {
  await visit(option("page", "/en/"));
  await wait(4500);
  const at = option("at", "");
  if (at) await go((await place(at)).top - height * 0.3);

  const events = [];
  on("Tracing.dataCollected", ({ value }) => value.forEach((event) => events.push(event)));
  const done = new Promise((ready) => on("Tracing.tracingComplete", ready));
  const kinds = ["toplevel", "devtools.timeline", "gpu", "gpu.angle"];
  await send("Tracing.start", { transferMode: "ReportEvents", traceConfig: { recordMode: "recordAsMuchAsPossible", includedCategories: kinds } }, true);
  await send("Profiler.enable");
  await send("Profiler.setSamplingInterval", { interval: 500 });
  await send("Profiler.start");
  await run(`window.__t = [performance.now()]; window.__on = true; (function f() { __t.push(performance.now()); if (__on) requestAnimationFrame(f); })()`);
  await wheel(Number(option("steps", "14")), Number(option("by", "90")));
  await wait(1200);
  const gaps = await run(`(() => { window.__on = false; return __t.slice(1).map((t, i) => [Math.round(t - __t[0]), t - __t[i]]).sort((a, b) => b[1] - a[1]).slice(0, 8); })()`);
  const { profile } = await send("Profiler.stop");
  await send("Tracing.end", {}, true);
  await done;
  console.log("Longest waits for a picture:", gaps.map(([when, gap]) => `${gap.toFixed(0)} ms at ${when}`).join(", "));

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
  const { startTime, nodes, samples, timeDeltas } = profile;
  const ms = (time) => `${(time / 1000).toFixed(0)} ms`;
  const when = (ts) => `at ${Math.round((ts - startTime) / 1000)}`;

  // Which code ran in each long task of the page. Functions have short names once built, so a bit of their text goes with them.
  const node = new Map(nodes.map((one) => [one.id, one]));
  const parent = new Map(nodes.flatMap(({ id, children = [] }) => children.map((child) => [child, id])));
  const sources = new Map();
  const text = async ({ url, lineNumber, columnNumber }) => {
    if (!url.startsWith("http")) return "";
    if (!sources.has(url)) sources.set(url, (await (await fetch(url)).text()).split("\n"));
    return (sources.get(url)[lineNumber] ?? "").slice(columnNumber, columnNumber + 90).replace(/\s+/g, " ");
  };
  let clock = startTime;
  const taken = samples.map((id, i) => ({ id, ts: (clock += timeDeltas[i]), dur: timeDeltas[i + 1] ?? 0 }));
  const tasks = spans
    .filter(({ thread, name, dur }) => names.get(thread) === "CrRendererMain" && /RunTask$/.test(name) && dur > over * 1000)
    .sort((a, b) => a.ts - b.ts);
  for (const { ts, dur } of tasks) {
    const own = new Map();
    const whole = new Map();
    for (const sample of taken) {
      if (sample.ts < ts || sample.ts > ts + dur) continue;
      own.set(sample.id, (own.get(sample.id) ?? 0) + sample.dur);
      for (let id = sample.id; id; id = parent.get(id)) whole.set(id, (whole.get(id) ?? 0) + sample.dur);
    }
    if (!own.size) continue;
    console.log(`\nThe page was busy for ${ms(dur)} ${when(ts)}`);
    const most = [...whole].filter(([id, time]) => time > dur * 0.12 && !/^\((root|program|idle)\)$/.test(node.get(id).callFrame.functionName));
    for (const [id, time] of most.slice(-14)) {
      const { callFrame } = node.get(id);
      console.log(`  ${ms(time).padStart(7)}, ${ms(own.get(id) ?? 0).padStart(6)} itself  ${callFrame.functionName || "(no name)"} ${callFrame.url.split("/").pop()}:${callFrame.columnNumber}  ${await text(callFrame)}`);
    }
  }

  const chip = spans.filter(({ thread, name, dur }) => names.get(thread) === "CrGpuMain" && /^(WebGL|RendererRasterWorker|RendererCompositor|DisplayCompositor)/.test(name) && dur > over * 1000);
  console.log("\nThe graphics process was busy with:", chip.sort((a, b) => b.dur - a.dur).slice(0, 14).map(({ name, ts, dur }) => `${name} ${ms(dur)} ${when(ts)}`).join(", ") || "nothing long");
  const asked = spans.filter(({ thread, name, dur }) => names.get(thread) === "CrRendererMain" && /^GLES2/.test(name) && dur > 4000);
  console.log("The page waited for the graphics card in:", asked.sort((a, b) => b.dur - a.dur).slice(0, 14).map(({ name, ts, dur }) => `${name.split("::").pop()} ${ms(dur)} ${when(ts)}`).join(", ") || "nothing");
  const built = spans.filter(({ name }) => name === "D3DCompile" || /warmUpGraphicsPipelineCache$/.test(name));
  if (built.length) {
    const from = Math.min(...built.map(({ ts }) => ts));
    const to = Math.max(...built.map(({ ts, dur }) => ts + dur));
    console.log(`Shaders built: ${built.length}, together ${ms(built.reduce((sum, { dur }) => sum + dur, 0))}, longest ${ms(Math.max(...built.map(({ dur }) => dur)))}, ${when(from)} to ${Math.round((to - startTime) / 1000)}`);
  }
} finally {
  await close();
}
process.exit(0);
