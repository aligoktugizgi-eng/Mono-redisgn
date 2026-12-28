// Fetches one component of React Bits to look at: npm run bits GlareHover
// Its licence (MIT with Commons Clause) allows it on a website and forbids selling it, so its code is not kept in this project.
import { mkdirSync, writeFileSync } from "node:fs";

const name = process.argv[2];
if (!/^[A-Za-z]+$/.test(name ?? "")) throw new Error("Which one? For example: npm run bits GlareHover. All of them: https://reactbits.dev");
const get = async (path) => {
  const answer = await fetch(`https://raw.githubusercontent.com/DavidHDev/react-bits/main/${path}`);
  return answer.ok ? answer.text() : "";
};

for (const kind of ["Animations", "Components", "TextAnimations", "Backgrounds"]) {
  const code = await get(`src/ts-default/${kind}/${name}/${name}.tsx`);
  if (!code) continue;
  const folder = `examples/bits-${name}`;
  mkdirSync(folder, { recursive: true });
  writeFileSync(`${folder}/${name}.tsx`, code);
  const style = await get(`src/ts-default/${kind}/${name}/${name}.css`);
  if (style) writeFileSync(`${folder}/${name}.css`, style);
  writeFileSync(`${folder}/LICENSE.md`, await get("LICENSE.md"));
  writeFileSync(
    `examples/bits-${name}.tsx`,
    `import Part from "./bits-${name}/${name}";\nimport { show } from "../bench";\n\nshow(<Part>{<p style={{ padding: "2rem 3rem" }}>${name}</p>}</Part>);\n`,
  );
  const needs = [...code.matchAll(/from ['"]([^.'"][^'"]*)['"]/g)].map(([, from]) => from).filter((from) => !/^react/.test(from));
  console.log(`examples/bits-${name}.tsx is ready.${needs.length ? ` It also needs: ${[...new Set(needs)].join(", ")}` : ""}`);
  process.exit();
}
throw new Error(`React Bits has no ${name}`);
