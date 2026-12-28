// Says how long each shader of a page takes to build on this computer, one after the other, with nothing cached.
// Windows is the slow case: there the browser translates every shader for Direct3D, which can take a second for one.
//
//   node shaders.mjs --serve --page /en/     --least 60: leaves out what took less, in ms
import { option, start, wait } from "./chrome.mjs";

const found = await start();
let programs;
try {
  await found.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `window.__programs = [];
    const { shaderSource, attachShader, linkProgram } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.shaderSource = function (shader, text) { shader.__text = text; return shaderSource.call(this, shader, text); };
    WebGL2RenderingContext.prototype.attachShader = function (program, shader) { (program.__texts ??= []).push(shader.__text); return attachShader.call(this, program, shader); };
    WebGL2RenderingContext.prototype.linkProgram = function (program) { __programs.push({ texts: program.__texts, where: this.canvas.closest?.("section")?.id || "the top" }); return linkProgram.call(this, program); };`,
  });
  await found.visit(option("page", "/en/"));
  await wait(4000);
  const tall = await found.run("document.documentElement.scrollHeight");
  await found.wheel(Math.ceil(tall / 300), 300, 160);
  await wait(3000);
  programs = await found.run("__programs");
} finally {
  await found.close();
}

// The same shader again costs nothing, so each is built once, in a browser that has never seen it.
const once = [...new Map(programs.map((one) => [one.texts.join(), one])).values()];
const fresh = await start();
try {
  await fresh.run(`window.gl = document.createElement("canvas").getContext("webgl2"); window.done = gl.getExtension("KHR_parallel_shader_compile"); 0`);
  const costs = [];
  for (const { texts, where } of once) {
    const ms = await fresh.run(`(async () => {
      const program = gl.createProgram();
      for (const [i, text] of ${JSON.stringify(texts)}.entries()) {
        const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      const from = performance.now();
      gl.linkProgram(program);
      while (done && !gl.getProgramParameter(program, done.COMPLETION_STATUS_KHR)) await new Promise((next) => setTimeout(next, 2));
      const built = performance.now() - from;
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      return [built, performance.now() - from - built];
    })()`);
    const own = texts[1].split("\n");
    const defines = own.filter((line) => /^#define/.test(line) && !/SHADER_|gl_Frag|varying|texture|saturate|PI|EPSILON|whiteComp|tone|OPAQUE|opaque|RECIPROCAL|RE_/i.test(line)).map((line) => line.replace("#define ", "").trim());
    const uniforms = [...texts[1].matchAll(/uniform \w+ (\w+)/g)].map(([, name]) => name).filter((name) => /^u[A-Z]/.test(name));
    costs.push({ where, ms, about: `${defines.join(" ")} | ${[...new Set(uniforms)].slice(0, 9).join(" ")} | ${texts[1].length} characters` });
  }
  const least = Number(option("least", "60"));
  console.log(`${costs.length} shaders, together ${(costs.reduce((sum, { ms }) => sum + ms[0], 0) / 1000).toFixed(1)} s, first use of all ${costs.reduce((sum, { ms }) => sum + ms[1], 0).toFixed(0)} ms`);
  for (const { where, ms, about } of costs.filter(({ ms }) => ms[0] >= least).sort((a, b) => b.ms[0] - a.ms[0])) {
    console.log(`${ms[0].toFixed(0).padStart(6)} ms, first use ${ms[1].toFixed(0).padStart(3)} ms  ${where.padEnd(14)} ${about}`);
  }
} finally {
  await fresh.close();
}
process.exit(0);
