import { clsx } from "clsx";

/** A football pitch in metres, to compare with. */
export const pitch = { length: 105, width: 68 };

/** Seen from above at 30 degrees. x runs to the lower right, y to the lower left, both in metres. */
const spot = (x: number, y: number, z = 0) => `${((x - y) * 0.866).toFixed(2)} ${((x + y) * 0.5 - z).toFixed(2)}`;
const outline = (x: number, y: number, w: number, d: number, z = 0) =>
  `M${spot(x, y, z)}L${spot(x + w, y, z)}L${spot(x + w, y + d, z)}L${spot(x, y + d, z)}Z`;

/** Halfway line, circle and penalty areas. */
function Pitch({ x, y }: { x: number; y: number }) {
  const { length, width } = pitch;
  const circle = Array.from({ length: 25 }, (_, i) => {
    const turn = (i / 24) * Math.PI * 2;
    return `${i ? "L" : "M"}${spot(x + length / 2 + 9.15 * Math.cos(turn), y + width / 2 + 9.15 * Math.sin(turn))}`;
  }).join("");
  return (
    <path
      d={
        outline(x, y, length, width) +
        `M${spot(x + length / 2, y)}L${spot(x + length / 2, y + width)}` +
        circle +
        outline(x, y + width / 2 - 20.16, 16.5, 40.32) +
        outline(x + length - 16.5, y + width / 2 - 20.16, 16.5, 40.32)
      }
    />
  );
}

/** A floor of this area as a square slab, with football pitches drawn to the same scale. */
export function ScaleFloor({ area, label, className }: { area: number; label: string; className?: string }) {
  const side = Math.sqrt(area);
  const { length, width } = pitch;
  const large = side >= length;
  const columns = Math.floor(side / length);
  const rows = Math.floor(side / width);
  // The slab, or the pitch around a small one, always fills the picture.
  const span = Math.max(side, length);
  const thick = span * 0.045;
  const reach = span * 0.9;
  const line = span / 420;

  return (
    <svg
      viewBox={`${(-reach).toFixed(1)} ${(-span * 0.06).toFixed(1)} ${(reach * 2).toFixed(1)} ${(span * 1.14).toFixed(1)}`}
      role="img"
      aria-label={label}
      fill="none"
      strokeLinejoin="round"
      strokeWidth={line}
      className={clsx("block w-full", className)}
    >
      <defs>
        <linearGradient id="scale-top" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--color-navy-3)" />
          <stop offset="0.45" stopColor="var(--color-navy-2)" />
          <stop offset="1" stopColor="var(--color-navy-1)" />
        </linearGradient>
      </defs>
      {!large && (
        <g className="stroke-line-strong">
          <Pitch x={0} y={(length - width) / 2} />
        </g>
      )}
      <g transform={large ? undefined : `translate(${spot((length - side) / 2, (length - side) / 2)})`}>
        <path d={`M${spot(0, side)}L${spot(side, side)}L${spot(side, side, -thick)}L${spot(0, side, -thick)}Z`} className="fill-jet-raised stroke-control" />
        <path d={`M${spot(side, 0)}L${spot(side, side)}L${spot(side, side, -thick)}L${spot(side, 0, -thick)}Z`} className="fill-jet stroke-control" />
        <path d={outline(0, 0, side, side)} fill="url(#scale-top)" className="stroke-soft" strokeWidth={line * 1.4} />
        {large && (
          <g className="stroke-soft/35">
            {Array.from({ length: columns * rows }, (_, i) => (
              <Pitch
                key={i}
                x={((i % columns) + 0.5) * (side / columns) - length / 2}
                y={(Math.floor(i / columns) + 0.5) * (side / rows) - width / 2}
              />
            ))}
          </g>
        )}
      </g>
    </svg>
  );
}
