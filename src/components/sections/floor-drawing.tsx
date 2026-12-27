import clsx from "clsx";
import type { CSSProperties } from "react";
import type { FloorPart } from "@/lib/partners";

/** Seen from above at 30 degrees. x runs to the lower right, y to the lower left, z up. In the drawing's own units. */
const spot = (x: number, y: number, z = 0) => [(x - y) * 0.866, (x + y) * 0.5 - z] as const;
const path = (...points: [x: number, y: number, z?: number][]) =>
  points.map((point, i) => `${i ? "L" : "M"}${spot(...point).map((n) => n.toFixed(1)).join(" ")}`).join("") + "Z";

const width = 300;
const depth = 230;

/** From the ground up: how thick each plate is, where it lies in the finished floor, and how far it rises when the floor opens. */
const plates: { part: Exclude<FloorPart, "joint">; thick: number; lift: number }[] = [
  { part: "ground", thick: 30, lift: 0 },
  { part: "concrete", thick: 46, lift: 44 },
  { part: "hardener", thick: 7, lift: 96 },
  { part: "coating", thick: 7, lift: 142 },
  { part: "surface", thick: 1.5, lift: 186 },
];

/** Always the same scatter, so that the server and the browser draw the same stones. */
const scatter = (count: number, seed: number) =>
  Array.from({ length: count }, (_, i) => {
    const next = (k: number) => {
      const n = Math.sin((i + 1) * 127.1 * k + seed * 311.7) * 43758.5453;
      return n - Math.floor(n);
    };
    return [next(1), next(2.3), next(3.7)] as const;
  });

/** Stones or fibres on the two cut faces of a plate. */
function Grain({ thick, fibres }: { thick: number; fibres?: boolean }) {
  return (
    <g>
      {scatter(fibres ? 78 : 60, thick).map(([a, b, c], i) => {
        const long = i % 5 < 3;
        const z = 4 + b * (thick - 8);
        const [x, y] = long ? spot(width * (0.02 + 0.96 * a), depth, z) : spot(width, depth * (0.02 + 0.96 * a), z);
        if (fibres && i % 2)
          return <path key={i} d={`M${x.toFixed(1)} ${y.toFixed(1)}l${(9 * Math.cos(c * 6.3)).toFixed(1)} ${(6 * Math.sin(c * 6.3)).toFixed(1)}`} />;
        return <ellipse key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} rx={(1.2 + c * 2.6).toFixed(1)} ry={(1 + c * 1.7).toFixed(1)} />;
      })}
    </g>
  );
}

interface FloorDrawingProps {
  /** The part that is lit. */
  part: FloorPart;
  /** Names of all parts, for screen readers and as labels. */
  names: Record<FloorPart, string>;
  className?: string;
}

/** A floor drawn in lines, layer by layer. It opens as it is scrolled to, see data-track, and one part of it is lit. */
export function FloorDrawing({ part, names, className }: FloorDrawingProps) {
  let height = 0;
  const label = plates.findIndex((plate) => plate.part === (part === "joint" ? "concrete" : part));
  return (
    <div data-track className={clsx("relative", className)}>
      <svg viewBox="-210 -238 505 520" role="img" aria-label={names[part]} className="w-full overflow-visible" fill="none" strokeLinejoin="round">
        {plates.map(({ part: name, thick, lift }, i) => {
          const z = height;
          height += thick;
          const lit = name === part;
          const top = z + thick;
          return (
            <g key={name} style={{ "--lift": `${-lift}px` } as CSSProperties} className="translate-y-[calc(var(--lift)*var(--p,1))]">
              <g className={lit ? "stroke-soft" : "stroke-line-strong"} strokeWidth={lit ? 1.3 : 1}>
                <path d={path([0, depth, z], [width, depth, z], [width, depth, top], [0, depth, top])} className={lit ? "fill-navy-2" : "fill-jet-soft"} />
                <path d={path([width, 0, z], [width, depth, z], [width, depth, top], [width, 0, top])} className={lit ? "fill-navy-1" : "fill-jet"} />
                <path d={path([0, 0, top], [width, 0, top], [width, depth, top], [0, depth, top])} className={clsx(lit ? "fill-navy-3" : "fill-jet-raised", name === "surface" && !lit && "fill-jet-raised/60")} />
              </g>
              {(name === "ground" || name === "concrete") && (
                <g transform={`translate(0 ${-z})`} className={lit ? "stroke-soft/60" : "stroke-line-strong"} strokeWidth={0.9}>
                  <Grain thick={thick} fibres={name === "concrete"} />
                </g>
              )}
              {name === "concrete" && (
                <g className={part === "joint" ? "stroke-soft" : "stroke-line-strong"} strokeWidth={part === "joint" ? 2.6 : 1}>
                  {/* The joint: sawn across the slab and down its edge. */}
                  <path d={path([width * 0.52, 0, top], [width * 0.52, depth, top], [width * 0.52, depth, part === "joint" ? z : top - 16])} />
                </g>
              )}
              {name === "surface" && (
                <g className={lit ? "stroke-soft/70" : "stroke-line-strong"} strokeWidth={1}>
                  {[0.16, 0.24, 0.62].map((at) => (
                    <path key={at} d={path([width * at, depth * 0.12, top], [width * at, depth * 0.88, top])} />
                  ))}
                </g>
              )}
              {i === label && (
                <g>
                  <path d={`M${spot(width, 0, z + thick / 2).map((n) => n.toFixed(1)).join(" ")}h22`} className="stroke-soft" strokeWidth={1} />
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
