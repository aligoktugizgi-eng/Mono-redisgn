/** Gives the curves of timeline.ts to Theatre.js, which plays them back and can show them in a panel. */
import { getProject } from "@theatre/core";
import { curves, LENGTH, type Key } from "./timeline";

/** How steep a curve is at each key, so that it runs through all of them softly and never past one (Fritsch and Carlson). */
function slopes(keys: readonly Key[]) {
  const rise = keys.slice(1).map(([at, value], i) => (value - keys[i]![1]) / (at - keys[i]![0] || 1));
  return keys.map(([at, , way], i) => {
    const [before, after] = [i > 0 && keys[i - 1]![2] !== "cut" ? rise[i - 1] : undefined, way !== "cut" ? rise[i] : undefined];
    if (way === "rest") return 0;
    if (before === undefined || after === undefined) return before ?? after ?? 0;
    if (before * after <= 0) return 0;
    const [a, b] = [at - keys[i - 1]![0], keys[i + 1]![0] - at];
    return (3 * (a + b)) / ((2 * b + a) / before + (b + 2 * a) / after);
  });
}

const track = (keys: readonly Key[]) => {
  const steep = slopes(keys);
  return {
    type: "BasicKeyframedTrack",
    keyframes: keys.map(([at, value, way], i) => {
      const [last, next] = [keys[i - 1], keys[i + 1]];
      const reach = (from: Key | undefined, to: Key | undefined) => (from && to && to[1] !== from[1] ? (steep[i]! * (to[0] - from[0])) / 3 / (to[1] - from[1]) : 0);
      return {
        id: `${i}`,
        // Two keys cannot share a moment, so the one after a cut comes a hair later.
        position: last?.[2] === "cut" ? at + 1e-6 : at,
        value,
        type: "bezier",
        connectedRight: way !== "cut",
        handles: [2 / 3, 1 - reach(last, [at, value]), 1 / 3, reach([at, value], next)],
      };
    }),
  };
};

const groups = Object.entries(curves);
const sheet = getProject("Monoblok film", {
  state: {
    definitionVersion: "0.4.0",
    revisionHistory: ["timeline"],
    sheetsById: {
      Film: {
        staticOverrides: { byObject: {} },
        sequence: {
          type: "PositionalSequence",
          length: LENGTH,
          subUnitsPerUnit: 60,
          tracksByObject: Object.fromEntries(
            groups.map(([name, tracks]) => [
              name,
              {
                trackData: Object.fromEntries(Object.entries(tracks).map(([key, keys]) => [key, track(keys)])),
                trackIdByPropPath: Object.fromEntries(Object.keys(tracks).map((key) => [JSON.stringify([key]), key])),
              },
            ]),
          ),
        },
      },
    },
  },
}).sheet("Film");

type Values = { [G in keyof typeof curves]: { [K in keyof (typeof curves)[G]]: number } };
const objects = groups.map(([name, tracks]) => [name, sheet.object(name, Object.fromEntries(Object.entries(tracks).map(([key, keys]) => [key, keys[0]![1]])))] as const);

export const ready = sheet.project.ready;
export const sequence = sheet.sequence;
/** All values at one moment, in seconds. */
export function at(seconds: number) {
  sequence.position = Math.min(seconds, LENGTH);
  return Object.fromEntries(objects.map(([name, object]) => [name, object.value])) as unknown as Values;
}
