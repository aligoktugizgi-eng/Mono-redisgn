import { cuts, HALF, pours } from "@/components/three/floor/model";
import type { View } from "@/components/three/floor/rig";
import { systems, wide, type PartId } from "@/components/three/floor/systems";

/** From the lowest up. */
const stack = ["base", "primer", "coating", "topcoat"] as const satisfies readonly PartId[];

interface Sheet {
  width: number;
  height: number;
  view: View;
  /** Further apart than in the viewer, in metres per layer. Phones have more height than width. */
  spread: number;
  /** Width of the main lines in pixels of the picture, and how far the dimensions stand off, in metres. */
  pen: number;
  off: number;
}

/**
 * The coating system with its layers apart, on a wide and on an upright sheet. stills.ts photographs the 3D model from the
 * same places, so the drawing and the floor lie exactly on each other.
 */
export const sheets = {
  wide: { width: 2400, height: 1350, view: { ...wide, dist: 8.5, y: 0.84 }, spread: 0, pen: 2.2, off: 0.3 },
  tall: { width: 1200, height: 1500, view: { ...wide, dist: 10, x: 0.02, y: 1.08 }, spread: 0.17, pen: 3.4, off: 0.15 },
} satisfies Record<string, Sheet>;
export type SheetName = keyof typeof sheets;

/** Vertical, in degrees. */
export const FOV = 26;
export const spreadOf = (id: PartId, { spread }: Sheet) => spread * Math.max(0, stack.indexOf(id as (typeof stack)[number]));

/** Near-black and navy paper, soft white lines, as in src/app/globals.css. */
const ink = { main: "#e9eaec", mark: "#9c9fa5", aid: "#767a81", grid: "#1a2740", top: "#0c1424", left: "#080d17", cut: "#122036", right: "#070b13" };

type Point = readonly [x: number, y: number, z: number];
type Corner = readonly [x: number, z: number];
type Spot = readonly [x: number, y: number];
/** Lines drawn at the same time, in pixels of the sheet. */
type Lines = Spot[][];

/** The same stones and cracks in every build. */
function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seen from above: back left, back right, around the cut corner, front left. */
const outline = (cut: number): readonly [Corner, Corner, Corner, Corner, Corner] => [
  [-HALF.x, -HALF.z],
  [HALF.x, -HALF.z],
  [HALF.x, HALF.z - cut],
  [HALF.x - cut, HALF.z],
  [-HALF.x, HALF.z],
];

/** The same camera as in three.js, for single points. */
function lens({ width, height, view }: Sheet) {
  const { az, pol, dist } = view;
  const [sa, ca, sp, cp] = [Math.sin(az), Math.cos(az), Math.sin(pol), Math.cos(pol)];
  const scale = height / 2 / Math.tan((FOV * Math.PI) / 360);
  return ([x, y, z]: Point): Spot => {
    const [dx, dy, dz] = [x - view.x, y - view.y, z - view.z];
    const right = dx * ca - dz * sa;
    const up = dy * sp - (dx * sa + dz * ca) * cp;
    const depth = dist - dy * cp - (dx * sa + dz * ca) * sp;
    return [width / 2 + (scale * right) / depth, height / 2 - (scale * up) / depth];
  };
}

const round = (value: number) => Number(value.toFixed(1));
const path = (lines: Lines) => lines.map((line) => `M${line.map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}`).join("");
const long = (line: Spot[]) => line.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - line[i]![0], y - line[i]![1]), 0);

/**
 * The drawing as an SVG file. src/components/sections/drawing.tsx draws it stroke by stroke and goes by these marks:
 *   data-layer     a layer, from the lowest up
 *   data-pen       lines that grow, and how long the longest of them is
 *   data-mark      those of them that show the material
 *   data-shade     what comes up behind and between them
 *   data-grid      the grid on the ground
 *   data-measures  the dimension lines
 */
export function draw(name: SheetName): string {
  const sheet: Sheet = sheets[name];
  const project = lens(sheet);
  const random = dice(7);
  const between = (from: number, to: number) => from + (to - from) * random();
  const line = (...points: Point[]) => points.map(project);
  const loop = (...points: Point[]) => line(...points, points[0]!);

  const shade = (d: string, attributes: string) => `<path data-shade="" d="${d}" ${attributes}/>`;
  const pen = (lines: Lines, colour: string, weight: number) =>
    `<path data-pen="${Math.ceil(Math.max(...lines.map(long)))}"${colour === ink.mark ? ' data-mark=""' : ""} d="${path(lines)}" stroke="${colour}" stroke-width="${round(sheet.pen * weight)}"/>`;
  const dashed = (lines: Lines, dashes: number[]) =>
    shade(path(lines), `stroke="${ink.aid}" stroke-width="${round(sheet.pen * 0.55)}" stroke-dasharray="${dashes.map((dash) => round(dash * sheet.pen)).join(" ")}"`);
  const dotted = (points: Point[]) =>
    shade(points.map((point) => `M${project(point).map(round).join(" ")}h.1`).join(""), `stroke="${ink.mark}" stroke-width="${round(sheet.pen * 1.15)}"`);

  /** A point on an upright face: metres along its foot, and height. */
  const face = ([ax, az]: Corner, [bx, bz]: Corner) => {
    const length = Math.hypot(bx - ax, bz - az);
    return { length, on: (u: number, y: number): Point => [ax + ((bx - ax) * u) / length, y, az + ((bz - az) * u) / length] };
  };

  /** Parallel lines at 45 degrees stand for resin. */
  const hatch = (a: Corner, b: Corner, low: number, high: number): Lines => {
    const { length, on } = face(a, b);
    const tall = high - low;
    const lines: Lines = [];
    for (let u = 0.0275 - tall; u < length; u += 0.055) {
      const [from, to] = [Math.max(u, 0), Math.min(u + tall, length)];
      if (to - from > tall * 0.25) lines.push(line(on(from, low + from - u), on(to, low + to - u)));
    }
    return lines;
  };

  /** Stones and sand stand for concrete. On the broken face they lie closer, with fibres between them. */
  const stones = (a: Corner, b: Corner, low: number, high: number, broken = false) => {
    const { length, on } = face(a, b);
    const gap = broken ? 0.052 : 0.062;
    const placed: Spot[] = [];
    const marks: Lines = [];
    const dots: Point[] = [];
    for (let i = 0; i < 900; i++) {
      const [u, y] = [between(0.03, length - 0.03), between(low + 0.035, high - 0.035)];
      if (placed.some(([pu, py]) => Math.hypot(pu - u, py - y) < gap)) continue;
      placed.push([u, y]);
      const turn = between(0, Math.PI * 2);
      const kind = random();
      if (broken && kind < 0.42) {
        const reach = between(0.03, 0.055);
        const bend = turn + between(-0.5, 0.5);
        marks.push(line(on(u - Math.cos(turn) * reach, y - Math.sin(turn) * reach * 0.8), on(u, y), on(u + Math.cos(bend) * reach, y + Math.sin(bend) * reach * 0.8)));
      } else if (kind < 0.62) {
        const size = between(0.012, 0.024);
        const tip = (n: number) => on(u + Math.cos(turn + n * 2.1) * size, y + Math.sin(turn + n * 2.1) * size);
        marks.push(loop(tip(0), tip(1), tip(2)));
      } else dots.push(on(u, y));
    }
    return { marks, dots };
  };

  /** A broken edge from one point to another. */
  const crack = ([ax, ay, az]: Point, [bx, by, bz]: Point, steps: number, amount: number): Point[] =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const loose = i > 0 && i < steps ? amount : 0;
      const off = between(-loose, loose);
      return [ax + (bx - ax) * t + off, ay + (by - ay) * t + between(-loose, loose) * 0.6, az + (bz - az) * t - off];
    });

  const heights = stack.map((id) => {
    const { rest, lift, tall } = systems.coating.parts[id]!;
    const low = rest + lift + spreadOf(id, sheet);
    return { id, low, high: low + tall };
  });

  const slab = (id: PartId, cut: number, low: number, high: number, n: number) => {
    const ring = outline(cut);
    const [backLeft, backRight, right, front, left] = ring;
    const at = ([x, z]: Corner, y: number): Point => [x, y, z];
    const wall = (a: Corner, b: Corner) => loop(at(a, low), at(b, low), at(b, high), at(a, high));
    const fill = (lines: Spot[], colour: string) => shade(path([lines]), `fill="${colour}"${id === "topcoat" ? ' fill-opacity=".55"' : ""}`);
    const faces =
      fill(loop(...ring.map((corner) => at(corner, high))), ink.top) + fill(wall(left, front), ink.left) + fill(wall(front, right), ink.cut) + fill(wall(right, backRight), ink.right);
    // What lies behind shows as a dashed line, once per layer.
    const behind = n ? "" : dashed([line(at(left, low), at(backLeft, low), at(backRight, low)), line(at(backLeft, low), at(backLeft, high))], [4, 3.4]);

    if (id === "base") {
      // Its corner is broken off, which shows the fibres.
      const sides = [stones(left, front, low, high), stones(front, right, low, high, true), stones(right, backRight, low, high)];
      return (
        faces +
        behind +
        dotted(sides.flatMap(({ dots }) => dots)) +
        pen(sides.flatMap(({ marks }) => marks), ink.mark, 0.62) +
        pen([line(...crack(at(front, high), at(right, high), 13, 0.011), at(backRight, high), at(backLeft, high), at(left, high), at(front, high))], ink.main, 1) +
        pen([line(at(left, high), at(left, low), at(front, low)), line(at(backRight, high), at(backRight, low), at(right, low))], ink.main, 1) +
        pen([crack(at(front, high), at(front, low), 8, 0.013), crack(at(right, high), at(right, low), 8, 0.013), crack(at(front, low), at(right, low), 11, 0.01)].map((points) => line(...points)), ink.main, 1)
      );
    }

    let inside = "";
    if (id === "coating") inside = pen([hatch(left, front, low, high), hatch(front, right, low, high), hatch(right, backRight, low, high)].flat(), ink.mark, 0.62);
    // Short strokes across a pane stand for something clear.
    if (id === "topcoat") inside = pen([[0, 0.13], [0.1, 0.24], [0.2, 0.13]].map(([dx, reach]) => line([-0.36 + dx! - reach!, high, -0.12 + reach!], [-0.36 + dx! + reach!, high, -0.12 - reach!])), ink.mark, 0.62);
    // The quartz in the second pour is open where the third stops short of it.
    if (id === "coating" && n === 1) {
      const { length, on } = face(front, right);
      inside += dotted(
        Array.from({ length: 130 }, () => {
          const [x, , z] = on(between(0.01, length - 0.01), 0);
          const back = between(0.004, 0.09);
          return [x - back, high, z - back];
        }),
      );
    }
    return (
      faces +
      behind +
      inside +
      pen([loop(...ring.map((corner) => at(corner, high)))], ink.main, 1) +
      pen([line(at(left, low), at(front, low), at(right, low), at(backRight, low))], ink.main, 1) +
      pen([left, front, right, backRight].map((corner) => line(at(corner, high), at(corner, low))), ink.main, 1)
    );
  };

  const layers = heights.map(({ id, low, high }, i) => {
    const next = heights[i + 1]?.low;
    const corners: Corner[] = [[-HALF.x, HALF.z], [HALF.x, -HALF.z], [-HALF.x, -HALF.z]];
    const axes = next === undefined ? "" : dashed(corners.map(([x, z]) => line([x, high, z], [x, next, z])), [9, 3, 1, 3]);
    // The coating is poured three times, and each pour stops a little earlier.
    const slabs = id === "coating" ? pours.map(([cut, foot, tall], n) => slab(id, cut, low + foot, low + foot + tall, n)) : [slab(id, cuts[id], low, high, 0)];
    return `<g data-layer="">${slabs.join("")}${axes}</g>`;
  });

  // A grid on the ground, the length and depth of the slab, and beside it the height of every layer. No figures, as nothing is to scale.
  const { width, height, off } = sheet;
  const slash = 0.035;
  const [x, z] = [HALF.x + off, HALF.z + off];
  const grid: Lines = [];
  for (let i = -9; i <= 9; i++) grid.push(line([i * 0.4, 0, -3.6], [i * 0.4, 0, 3.6]), line([-3.6, 0, i * 0.4], [3.6, 0, i * 0.4]));
  const ground: Lines = [
    line([-HALF.x - 0.05, 0, z], [HALF.x + 0.05, 0, z]),
    ...[-HALF.x, HALF.x - cuts.base, HALF.x].flatMap((at) => [line([at, 0, HALF.z + 0.04], [at, 0, z + 0.05]), line([at - slash, 0, z + slash], [at + slash, 0, z - slash])]),
    line([x, 0, -HALF.z - 0.05], [x, 0, HALF.z + 0.05]),
    ...[-HALF.z, HALF.z - cuts.base, HALF.z].flatMap((at) => [line([HALF.x + 0.04, 0, at], [x + 0.05, 0, at]), line([x - slash, 0, at + slash], [x + slash, 0, at - slash])]),
  ];
  const stops = heights.flatMap(({ low, high }) => [low, high]);
  const chain: Lines = [
    line([x, stops[0]!, -HALF.z], [x, stops.at(-1)!, -HALF.z]),
    ...stops.flatMap((y) => [line([HALF.x + 0.04, y, -HALF.z], [x + 0.05, y, -HALF.z]), line([x - slash * 0.8, y - slash * 0.8, -HALF.z], [x + slash * 0.8, y + slash * 0.8, -HALF.z])]),
  ];

  const [cx, cy] = [width / 2, height * 0.62];
  const [reach, squash] = [Math.max(width, height) / 2, width > height ? 0.55 : 0.8];
  const glow = (id: string, colour: string, opacity: number) =>
    `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${round(cy / squash)}" r="${reach}" gradientTransform="scale(1 ${squash})"><stop offset=".2" stop-color="${colour}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></radialGradient>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="none" stroke-linecap="round" stroke-linejoin="round">` +
    `<defs>${glow("drawing-paper", "#0a1628", 0.6)}${glow("drawing-grid", ink.grid, 1)}</defs>` +
    `<path fill="url(#drawing-paper)" d="M0 0h${width}v${height}H0z"/>` +
    shade(path(grid), `data-grid="" stroke="url(#drawing-grid)" stroke-width="${round(sheet.pen * 0.7)}"`) +
    `<g data-measures="">${pen(ground, ink.aid, 0.6)}${pen(chain, ink.aid, 0.6)}</g>` +
    `${layers.join("")}</svg>`
  );
}

/** Where the left corner of each layer is, from the surface down, in percent of the sheet: across, halfway up and at its top. */
export function corners(name: SheetName) {
  const sheet: Sheet = sheets[name];
  const project = lens(sheet);
  return stack.toReversed().map((id) => {
    const { rest, lift, tall } = systems.coating.parts[id]!;
    const low = rest + lift + spreadOf(id, sheet);
    const [x, middle] = project([-HALF.x, low + tall / 2, HALF.z]);
    const [, top] = project([-HALF.x, low + tall, HALF.z]);
    return [(x / sheet.width) * 100, (middle / sheet.height) * 100, (top / sheet.height) * 100].map(round);
  });
}
