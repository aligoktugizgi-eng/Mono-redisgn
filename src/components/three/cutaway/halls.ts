/**
 * What a photograph shows, measured in it. All from 0 at the top or the left to 1.
 *
 * With the horizon and the line where things stand on the floor, one picture is enough to look into the hall from
 * another height: the floor is seen flatter or steeper, everything else keeps its shape.
 */
export interface Hall {
  horizon: number;
  /** Exposure, so that every hall is about as bright as the next. */
  light: number;
  /** Where things stand on the floor, from left to right. */
  foot: readonly (readonly [x: number, y: number])[];
  /** What stands in front of them. */
  columns?: readonly Column[];
}

export interface Column {
  /**
   * Its sides, under the ceiling and at the foot, a little inside the edges of the picture: a column looks the same a
   * hand's breadth higher, what is behind it does not.
   */
  sides: readonly [left: readonly [number, number], right: readonly [number, number]];
  /** The box around its foot. */
  foot: readonly [left: number, right: number, top: number, floor: number];
}

export const halls: Record<string, Hall> = {
  warehouse: {
    horizon: 0.283,
    light: 1.2,
    foot: [
      [0, 0.383], [0.07, 0.374], [0.14, 0.361], [0.23, 0.342], [0.29, 0.332], [0.34, 0.32], [0.37, 0.314], [0.41, 0.307], [0.45, 0.302],
      [0.49, 0.304], [0.52, 0.31], [0.56, 0.32], [0.6, 0.324], [0.66, 0.337], [0.7, 0.347], [0.74, 0.353], [0.78, 0.367], [0.83, 0.374], [0.92, 0.379], [0.98, 0.39], [1, 0.4],
    ],
  },
  "heavy-industry": {
    horizon: 0.345,
    light: 1,
    foot: [
      [0, 0.377], [0.1, 0.381], [0.35, 0.382], [0.54, 0.384], [0.602, 0.387], [0.7, 0.388], [0.76, 0.392], [1, 0.396],
    ],
    columns: [
      { sides: [[0.3518, 0.3518], [0.3738, 0.3738]], foot: [0.3505, 0.3756, 0.3474, 0.386] },
      { sides: [[0.5458, 0.5452], [0.595, 0.5942]], foot: [0.5432, 0.5978, 0.3315, 0.398] },
    ],
  },
  hangar: {
    horizon: 0.306,
    light: 1.1,
    foot: [
      [0, 0.344], [0.25, 0.346], [0.4, 0.34], [0.5, 0.336], [0.62, 0.337], [0.7, 0.362], [0.78, 0.366], [1, 0.361],
    ],
  },
  "public-hall": {
    horizon: 0.34,
    light: 1.55,
    foot: [
      [0, 0.386], [0.1, 0.381], [0.231, 0.381], [0.335, 0.374], [1, 0.374],
    ],
    columns: [
      { sides: [[0.2318, 0.234], [0.3318, 0.3326]], foot: [0.2326, 0.3346, 0.388, 0.407] },
      { sides: [[0.813, 0.8112], [0.8538, 0.852]], foot: [0.8103, 0.853, 0.372, 0.381] },
    ],
  },
};
