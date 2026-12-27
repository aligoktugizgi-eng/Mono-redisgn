import { MathUtils } from "three";
import { systemIds, type SystemId } from "@/lib/floor-systems";
import type { View } from "./rig";
import { systems } from "./systems";

/** A place where the camera comes to rest. */
export interface Shot {
  view: View;
  /** How far the camera is from what is in focus. */
  sharp: number;
  /** Moves the whole picture right and down, in shares of its size, to leave room for the text. */
  shift: readonly [number, number];
  /** How far the studio's lights are turned away from the camera. The difference between two shots sends reflections gliding. */
  lamp: number;
}

export interface Moment {
  system: SystemId;
  /** Layer that is picked out, counted from the surface down. */
  row?: number;
  /** 0 with the layers on each other, 1 with the layers apart. */
  open: number;
  /** Strength of the light. */
  power?: number;
  /** A few drops of water fall here, if the floor is sealed. */
  wet?: true;
  /** Beside the text on wide screens, above it on upright ones. */
  wide: Shot;
  tall: Shot;
  /** How far the camera steps aside on its way to the next scene, to watch the work. */
  aside?: Partial<View>;
}

/** How far the floor has come. */
export interface Work {
  system: SystemId;
  /** How much of each layer has been laid, from the lowest up, 0 to 1. */
  laid: readonly number[];
  open: number;
}

/** What a film shows. Every moment follows from its place in the film alone, so it plays forwards, backwards and from anywhere. */
export interface Plot {
  scenes: readonly Moment[];
  /** The floor on the way from one scene to the next. */
  work: (from: Moment, to: Moment, index: number, share: number) => Work;
}

const rows = [0, 1, 2, 3];
const smoother = (x: number) => MathUtils.smootherstep(x, 0, 1);
export const share = (x: number, from: number, to: number) => MathUtils.clamp((x - from) / (to - from), 0, 1);

/** Each finished floor close up, as its own page opens. */
const covers: Record<SystemId, Moment> = {
  coating: {
    system: "coating",
    row: 1,
    open: 1,
    wide: { view: { az: 0.36, pol: 1.21, dist: 3.3, x: 0.24, y: 1.1, z: 0.45 }, sharp: 2.7, shift: [0.19, 0.02], lamp: 0 },
    tall: { view: { az: 0.36, pol: 1.21, dist: 5.1, x: 0.28, y: 0.98, z: 0.36 }, sharp: 4.45, shift: [0.02, -0.085], lamp: 0 },
  },
  xcoat: {
    system: "xcoat",
    row: 1,
    open: 0,
    wide: { view: { az: 0.62, pol: 1.27, dist: 3.1, x: 0.4, y: 0.42, z: 0.35 }, sharp: 2.5, shift: [0.18, 0.02], lamp: 0 },
    tall: { view: { az: 0.62, pol: 1.25, dist: 3.7, x: 0.5, y: 0.35, z: 0.4 }, sharp: 2.95, shift: [0, -0.14], lamp: 0 },
  },
  polishing: {
    system: "polishing",
    row: 1,
    open: 0.35,
    wide: { view: { az: 0.5, pol: 1.2, dist: 3.2, x: 0.35, y: 0.62, z: 0.4 }, sharp: 2.6, shift: [0.18, 0.02], lamp: 0 },
    tall: { view: { az: 0.45, pol: 1.19, dist: 3.9, x: 0.45, y: 0.52, z: 0.42 }, sharp: 3.2, shift: [0, -0.14], lamp: 0 },
  },
  concrete: {
    system: "concrete",
    row: 0,
    open: 0,
    wide: { view: { az: 0.5, pol: 1.22, dist: 3.1, x: 0.45, y: 0.38, z: 0.4 }, sharp: 2.5, shift: [0.18, 0.02], lamp: 0 },
    tall: { view: { az: 0.5, pol: 1.2, dist: 3.7, x: 0.5, y: 0.33, z: 0.42 }, sharp: 2.95, shift: [0, -0.14], lamp: 0 },
  },
};

/** The way up from the ground, one scene for each layer, while the camera walks around the open corner. Then the layers part. */
const steps: readonly Omit<Moment, "system">[] = [
  {
    row: 3,
    open: 0,
    power: 0.68,
    wide: { view: { az: 1.36, pol: 1.33, dist: 3.9, x: 0.2, y: 0.24, z: 0.1 }, sharp: 3.05, shift: [0.18, 0.02], lamp: 0.16 },
    tall: { view: { az: 1.3, pol: 1.3, dist: 5.2, x: 0.2, y: 0.24, z: 0.1 }, sharp: 4.4, shift: [0, -0.15], lamp: 0.16 },
  },
  {
    row: 2,
    open: 0,
    wide: { view: { az: 1.08, pol: 1.2, dist: 3.9, x: 0.22, y: 0.36, z: 0.12 }, sharp: 3.2, shift: [0.18, 0.02], lamp: 0 },
    tall: { view: { az: 1.04, pol: 1.17, dist: 5.2, x: 0.22, y: 0.32, z: 0.12 }, sharp: 4.5, shift: [0, -0.15], lamp: 0 },
  },
  {
    row: 1,
    open: 0,
    wide: { view: { az: 0.8, pol: 1.2, dist: 3.7, x: 0.42, y: 0.44, z: 0.32 }, sharp: 2.9, shift: [0.2, 0.02], lamp: 0 },
    tall: { view: { az: 0.8, pol: 1.19, dist: 4.5, x: 0.4, y: 0.42, z: 0.3 }, sharp: 3.75, shift: [0, -0.15], lamp: 0 },
  },
  {
    row: 0,
    open: 0,
    wet: true,
    wide: { view: { az: 0.5, pol: 1.15, dist: 3, x: 0.42, y: 0.54, z: 0.36 }, sharp: 3.1, shift: [0.24, 0.03], lamp: 0.12 },
    tall: { view: { az: 0.45, pol: 1.12, dist: 3.4, x: 0.47, y: 0.5, z: 0.38 }, sharp: 3.55, shift: [0, -0.145], lamp: 0.08 },
  },
  {
    open: 1,
    wide: { view: { az: 0.62, pol: 1.13, dist: 8, x: 0, y: 0.8, z: 0 }, sharp: 7.7, shift: [0.18, 0.045], lamp: 0 },
    tall: { view: { az: 0.62, pol: 1.13, dist: 9.4, x: 0, y: 0.8, z: 0 }, sharp: 9.1, shift: [0, -0.14], lamp: 0 },
  },
];

/** Between two scenes, a layer is laid from here to here. */
const laying = { from: 0.16, to: 0.92 };
/** Scrolling on from the finished floor runs the work backwards, the top layer first. */
const lifting = { from: 0.06, gap: 0.17, lasts: 0.44 };

/** The film of a system's own page. It opens on the finished floor, runs back to what was there before, and builds the floor up again. */
export const building = (system: SystemId): Plot => ({
  scenes: [covers[system], ...steps.map((step) => ({ ...step, system }))],
  work: (from, to, index, t) => ({
    system,
    // Before the work runs backwards, the layers come together.
    open: MathUtils.lerp(from.open, to.open, index === 0 ? smoother(share(t, 0, 0.6)) : smoother(share(t, 0.1, 1))),
    laid: rows.map((row) => {
      if (index > 0) return index > row ? 1 : index === row ? share(t, laying.from, laying.to) : 0;
      const start = lifting.from + (rows.length - 1 - row) * lifting.gap;
      // What lies at the bottom was there before.
      return row === 0 ? 1 : 1 - share(t, start, start + lifting.lasts);
    }),
  }),
});

/** Between two systems: until when the old floor is taken back, from when the new one is laid, and how long a layer takes. */
const change = { from: 0.05, swap: 0.47, to: 0.95, lasts: 0.25 };

/** All systems in one film. The same floor is taken back and laid again as the next one. */
export const range: Plot = {
  scenes: [
    {
      system: systemIds[0],
      open: 0,
      wide: { view: { az: 0.95, pol: 1.37, dist: 5.2, x: 0, y: 0.42, z: 0 }, sharp: 4.2, shift: [0.19, 0.04], lamp: 0.1 },
      tall: { view: { az: 0.95, pol: 1.33, dist: 6.6, x: 0, y: 0.42, z: 0 }, sharp: 5.6, shift: [0, -0.1], lamp: 0.1 },
    },
    ...systemIds.map((id): Moment => ({ ...covers[id], aside: { az: 0.5, pol: -0.05, dist: 2.1, x: -0.25, y: -0.12, z: -0.2 } })),
  ],
  work: (from, to, _, t) => {
    if (from.system === to.system) return { system: to.system, open: MathUtils.lerp(from.open, to.open, smoother(share(t, 0.2, 1))), laid: [1, 1, 1, 1] };
    const { swap, lasts } = change;
    // Only the concrete floor starts with an empty hall. Everywhere else the slab stays.
    const lowest = systems[to.system].parts.underlay || systems[from.system].parts.underlay ? 0 : 1;
    const wait = (order: number, room: number) => (order / (rows.length - 1 - lowest)) * (room - lasts);
    if (t < swap) {
      const laid = rows.map((row) => {
        const start = change.from + wait(rows.length - 1 - row, swap - change.from);
        return row < lowest ? 1 : 1 - share(t, start, start + lasts);
      });
      return { system: from.system, open: from.open * (1 - smoother(share(t, 0, 0.24))), laid };
    }
    // Layers that part again at the end have to be dry by then.
    const end = to.open > 0 ? change.to - 0.1 : change.to;
    const laid = rows.map((row) => {
      const start = swap + wait(row - lowest, end - swap);
      return row < lowest ? 1 : share(t, start, start + lasts);
    });
    return { system: to.system, open: to.open * smoother(share(t, end, 1)), laid };
  },
};
