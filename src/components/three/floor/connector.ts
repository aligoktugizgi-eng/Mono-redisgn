import { useCallback, useEffect, useRef } from "react";
import type { Point } from "./floor-scene";

/** Edges of the page the line runs between, in pixels of the frame around both panels. */
interface Place {
  /** The list stands to the left of the model, as in Arabic. */
  mirrored: boolean;
  left: number;
  top: number;
  bend: number;
  list: number;
  rows: number[];
}

/**
 * The fine line from the picked layer in the 3D model to its row in the list.
 * Drawn straight into the SVG on every frame, without React.
 */
export function useConnector(row: number, calm: boolean) {
  const frame = useRef<HTMLDivElement>(null);
  const line = useRef<SVGGElement>(null);
  const place = useRef<Place | null>(null);
  const ends = useRef<{ left: Point; right: Point; shown: boolean } | null>(null);
  const wanted = useRef({ row, calm });
  useEffect(() => {
    wanted.current = { row, calm };
  }, [row, calm]);
  /** Where the line meets the list now. It glides to a newly picked row. */
  const level = useRef<number | null>(null);

  const draw = useCallback((seconds: number) => {
    const [path, dot] = line.current?.children ?? [];
    if (!line.current || !path || !dot || !place.current || !ends.current) return;
    const { mirrored, left, top, bend, list, rows } = place.current;
    const goal = rows[wanted.current.row] ?? 0;
    level.current ??= goal;
    level.current = wanted.current.calm ? goal : goal + (level.current - goal) * Math.exp(-7 * seconds);
    const end = mirrored ? ends.current.left : ends.current.right;
    const x = (left + end.x).toFixed(1);
    const y = (top + end.y).toFixed(1);
    path.setAttribute("d", `M${x} ${y}H${bend}V${level.current.toFixed(1)}H${list}`);
    dot.setAttribute("cx", x);
    dot.setAttribute("cy", y);
    // No room for it when the model is turned or zoomed over the bend.
    const room = mirrored ? Number(x) > bend + 6 : Number(x) < bend - 6;
    line.current.style.opacity = ends.current.shown && room ? "1" : "0";
  }, []);

  useEffect(() => {
    const root = frame.current;
    const model = root?.querySelector<HTMLElement>("[data-floor-panel]");
    const list = root?.querySelector<HTMLElement>("ol");
    if (!root || !model || !list) return;
    const sharp = (value: number) => Math.round(value * devicePixelRatio) / devicePixelRatio + 0.5;
    // Offsets ignore transforms, so rows still arriving count as already in place.
    const measure = () => {
      const mirrored = list.offsetLeft < model.offsetLeft;
      const rows = [...list.children].map((item) => {
        const { offsetTop, offsetHeight } = item as HTMLElement;
        return sharp(offsetTop + offsetHeight - 1);
      });
      place.current = {
        mirrored,
        rows,
        left: model.offsetLeft,
        top: model.offsetTop,
        bend: sharp(mirrored ? model.offsetLeft + 20 : model.offsetLeft + model.offsetWidth - 20),
        list: mirrored ? list.offsetLeft + list.offsetWidth : list.offsetLeft,
      };
      level.current = null;
      draw(0);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(list);
    return () => observer.disconnect();
  }, [draw]);

  const onOutline = useCallback(
    (left: Point, right: Point, seconds: number, shown: boolean) => {
      ends.current = { left, right, shown };
      draw(seconds);
    },
    [draw],
  );

  return { frame, line, onOutline };
}
