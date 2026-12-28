import { Floor } from "@/components/three/marking/floor";

/** Look at the floor alone, with a statement drawn straight onto a canvas. */
const font = new FontFace("Archivo", "url(/archivo.woff2)", { weight: "100 900", stretch: "62% 125%" });
document.fonts.add(await font.load());
const [width, height] = [innerWidth, innerHeight];
const canvas = document.body.appendChild(document.createElement("canvas"));
Object.assign(canvas.style, { width: "100%", height: "100%", display: "block" });
const floor = new Floor(canvas);
// ?CORE=0.1&HAZE=0.3 tries other values.
for (const [name, value] of new URLSearchParams(location.search))
  floor.material.fragmentShader = floor.material.fragmentShader.replace(new RegExp(`const float ${name} = [^;]+;`), `const float ${name} = ${value};`);
await Promise.all([floor.compile(), floor.lay({ surface: "/textures/marking.avif", grain: "/textures/marking-grain.avif", resin: "/textures/floor-resin.webp" })]);
const words = document.createElement("canvas");
const box = { left: 0, top: 0, width, height };
[words.width, words.height] = [width * devicePixelRatio, height * devicePixelRatio];
const pen = words.getContext("2d")!;
pen.fillRect(0, 0, words.width, words.height);
pen.scale(devicePixelRatio, devicePixelRatio);
pen.fillStyle = "#fff";
const size = Math.min(64, width * 0.026 + 26.7);
pen.font = `500 ${size}px Archivo`;
pen.fontStretch = "semi-expanded";
pen.letterSpacing = "-0.022em";
const lines = ["Monoblok treats industrial floors", "as infrastructure that carries", "operational performance, not", "as a simple surface application."];
const top = height / 2 - size * 1.05 * 2 + size * 0.8;
lines.forEach((line, i) => pen.fillText(line, 46, top + i * size * 1.05));
floor.paint(words, box);
floor.arrange({ metre: 900, free: 46 + pen.measureText(lines[0]!).width + 20, side: 1, page: 0.00152, edge: [190, 220] });
floor.resize(width, height, devicePixelRatio);
Object.assign(window, { still: { draw: (at: number) => floor.draw(at * height) } });
