import { Color, Vector2 } from "three";
import type { SystemId } from "@/lib/floor-systems";
import type { SheetLook } from "./materials";
import type { View } from "./rig";

/** The objects the model is made of. Each system arranges and dresses them differently. */
export const partIds = ["topcoat", "coating", "primer", "base", "underlay"] as const;
export type PartId = (typeof partIds)[number];

export interface Setup {
  /** Height of the underside with the floor assembled. */
  rest: number;
  /** How far it rises when the layers separate. */
  lift: number;
  tall: number;
  /** How much light it keeps from the layers below, 0 to 1. */
  stops: number;
  /** 0 shows the three pours of the coating, 1 joins them into one body. */
  joined: number;
}

export interface System {
  /** 1 for resin, which spreads in tongues when poured. 0 for concrete, which machines work in straight lines. */
  wild: 0 | 1;
  /** Water cannot soak into its surface and stands on it in beads. */
  sealed: boolean;
  /** Which part stands for each row of the list, from the surface down. */
  rows: readonly [PartId, PartId, PartId, PartId];
  parts: Partial<Record<PartId, Setup>>;
  looks: Partial<Record<PartId, SheetLook>>;
}

/** The whole model, layers apart. */
export const wide: View = { az: 0.62, pol: 1, dist: 7.9, x: 0, y: 0.82, z: 0 };
/** The finished floor, layers together. */
export const whole: Partial<View> = { pol: 1.15, dist: 7.3, x: 0, y: 0.3, z: 0 };
/** Low and close, with the broken corner in the left third. The entrance starts here. */
export const opening: View = { az: 1.42, pol: 1.4, dist: 4.5, x: 0.3, y: 0.3, z: 0 };
/** Close over the slab, with the pour coming towards the camera. */
export const casting: View = { az: 1.0, pol: 1.17, dist: 5.7, x: 0.06, y: 0.42, z: 0.02 };
/**
 * Close-ups: the camera dives to the front edge of one layer, between its neighbours.
 * Heights count from the middle of the layer, so one shot serves every system.
 */
export const closeups: Record<PartId, View> = {
  topcoat: { az: 0.6, pol: 1.11, dist: 3.1, x: 0.46, y: -0.03, z: 0.4 },
  coating: { az: 0.62, pol: 1.24, dist: 4.4, x: 0.48, y: -0.08, z: 0.4 },
  primer: { az: 0.5, pol: 1.17, dist: 4.6, x: 0.4, y: 0, z: 0.35 },
  base: { az: 0.9, pol: 1.27, dist: 4.3, x: 0.58, y: 0.06, z: 0.36 },
  underlay: { az: 0.7, pol: 1.22, dist: 4.4, x: 0.45, y: 0.2, z: 0.35 },
};
/** The same with the layers together: every one of them shows as a step at the cut corner. */
export const stairs: View = { az: 0.79, pol: 1.16, dist: 4.4, x: 0.42, y: 0, z: 0.32 };

const look = (values: Partial<SheetLook> & Pick<SheetLook, "body">): SheetLook => ({
  density: 1,
  rough: 0.1,
  peel: new Vector2(0, 0),
  mineral: 0,
  ground: 0,
  strata: 0,
  edge: 0,
  trowel: 0,
  ...values,
});

const clear = look({ body: new Color(0.016, 0.018, 0.022), density: 0.06, rough: 0.02, peel: new Vector2(0.0013, 0.0003), edge: 1.25 });
const smoked = look({ body: new Color(0.0085, 0.0105, 0.0145), density: 0.36, rough: 0.07, peel: new Vector2(0.0032, 0.0018), edge: 0.5 });
const slab: Setup = { rest: 0, lift: 0, tall: 0.44, stops: 1, joined: 0 };

export const systems: Record<SystemId, System> = {
  /** RINOL epoxy build-up: primer, quartz-filled epoxy, clear top coat. */
  coating: {
    wild: 1,
    sealed: true,
    rows: ["topcoat", "coating", "primer", "base"],
    parts: {
      base: slab,
      primer: { rest: 0.44, lift: 0.39, tall: 0.034, stops: 0.72, joined: 0 },
      coating: { rest: 0.474, lift: 0.82, tall: 0.2, stops: 1, joined: 0 },
      topcoat: { rest: 0.674, lift: 1.2, tall: 0.06, stops: 0.1, joined: 0 },
    },
    looks: {
      primer: smoked,
      coating: look({ body: new Color(0.0036, 0.0054, 0.0098), rough: 0.05, peel: new Vector2(0.002, 0.0006), strata: 1 }),
      topcoat: clear,
    },
  },
  /** One deep, mirror-bright body over the existing floor. */
  xcoat: {
    wild: 1,
    sealed: true,
    rows: ["topcoat", "coating", "primer", "base"],
    parts: {
      base: slab,
      primer: { rest: 0.44, lift: 0.4, tall: 0.022, stops: 0.72, joined: 0 },
      coating: { rest: 0.462, lift: 0.86, tall: 0.115, stops: 1, joined: 1 },
      topcoat: { rest: 0.577, lift: 1.32, tall: 0.024, stops: 0.08, joined: 0 },
    },
    looks: {
      primer: smoked,
      coating: look({ body: new Color(0.0021, 0.0025, 0.0033), rough: 0.045, peel: new Vector2(0.0022, 0.0005) }),
      topcoat: look({ ...clear, density: 0.04, rough: 0.025, peel: new Vector2(0.003, 0.0005), edge: 1.4 }),
    },
  },
  /** The same concrete after each diamond step, then the chemical protection. */
  polishing: {
    wild: 0,
    sealed: true,
    rows: ["topcoat", "coating", "primer", "base"],
    parts: {
      base: slab,
      primer: { rest: 0.44, lift: 0.38, tall: 0.052, stops: 1, joined: 0 },
      coating: { rest: 0.492, lift: 0.8, tall: 0.052, stops: 1, joined: 1 },
      topcoat: { rest: 0.544, lift: 1.24, tall: 0.02, stops: 0.08, joined: 0 },
    },
    looks: {
      primer: look({ body: new Color(0.1, 0.1, 0.1), rough: 0.46, mineral: 1, ground: 0.55 }),
      coating: look({ body: new Color(0.1, 0.1, 0.1), rough: 0.075, peel: new Vector2(0.003, 0), mineral: 1, ground: 1 }),
      topcoat: look({ ...clear, density: 0.035, rough: 0.02, peel: new Vector2(0.002, 0.0003), edge: 1.4 }),
    },
  },
  /** From the underlay up: steel fibre concrete, laser screeding, power trowelling. */
  concrete: {
    wild: 0,
    sealed: false,
    rows: ["topcoat", "coating", "base", "underlay"],
    parts: {
      underlay: { rest: 0, lift: 0, tall: 0.014, stops: 1, joined: 0 },
      base: { rest: 0.014, lift: 0.34, tall: 0.44, stops: 1, joined: 0 },
      coating: { rest: 0.454, lift: 0.78, tall: 0.07, stops: 1, joined: 1 },
      topcoat: { rest: 0.524, lift: 1.2, tall: 0.028, stops: 1, joined: 0 },
    },
    looks: {
      underlay: look({ body: new Color(0.0045, 0.005, 0.006), rough: 0.26, peel: new Vector2(0.05, 0.05) }),
      coating: look({ body: new Color(0.075, 0.075, 0.074), rough: 0.42, peel: new Vector2(0.02, 0.012), mineral: 0.6, trowel: -1 }),
      topcoat: look({ body: new Color(0.052, 0.053, 0.0545), rough: 0.21, peel: new Vector2(0.012, 0.004), mineral: 0.14, trowel: 1 }),
    },
  },
};
