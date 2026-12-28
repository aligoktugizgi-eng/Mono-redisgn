// The workbench: npm start, then open http://localhost:3222/lab/
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { context } from "esbuild";

const here = fileURLToPath(new URL(".", import.meta.url));
export const examples = readdirSync(`${here}examples`).filter((file) => file.endsWith(".tsx")).map((file) => file.slice(0, -4));

/** Builds the examples again on every visit. The project's own pictures and models can be loaded from /public/. */
export async function serve() {
  const bench = await context({
    absWorkingDir: here,
    entryPoints: examples.map((name) => `examples/${name}.tsx`),
    outdir: "build",
    bundle: true,
    format: "esm",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"development"', __EXAMPLES__: JSON.stringify(examples) },
    logLevel: "warning",
  });
  await bench.serve({ host: "127.0.0.1", port: 3222, servedir: ".." });
  return bench;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await serve();
  console.log(`http://localhost:3222/lab/   ${examples.join(", ")}`);
}
