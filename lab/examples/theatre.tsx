// Theatre.js: the camera's flight around the floor as curves on a time line. Drag them in the panel, then write the numbers into
// `systems.ts`. A drawing board only: the panel is under the AGPL and must not be shipped, and there has been no new version since 2024.
import { getProject, types } from "@theatre/core";
import panel from "@theatre/studio";
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { MathUtils } from "three";
import { show, Studio } from "../bench";

/** Seconds and values of one curve, with a soft start and end between each two. */
const curve = (...points: [at: number, value: number][]) => ({
  type: "BasicKeyframedTrack",
  keyframes: points.map(([position, value], i) => ({ id: `${position}-${i}`, position, value, connectedRight: true, handles: [0.5, 1, 0.5, 0], type: "bezier" })),
});
const curves = { turn: curve([0, -58], [4, 38], [7, 24]), tilt: curve([0, 86], [4, 62], [7, 70]), distance: curve([0, 7.2], [4, 4.1], [7, 2.6]) };
const state = {
  definitionVersion: "0.4.0",
  revisionHistory: ["start"],
  sheetsById: {
    Floor: {
      staticOverrides: { byObject: {} },
      sequence: {
        type: "PositionalSequence",
        length: 7,
        subUnitsPerUnit: 30,
        tracksByObject: { Camera: { trackData: curves, trackIdByPropPath: Object.fromEntries(Object.keys(curves).map((name) => [JSON.stringify([name]), name])) } },
      },
    },
  },
};

// The package is older than today's modules, so its panel may sit one step deeper.
("default" in panel ? (panel.default as typeof panel) : panel).initialize();
const flight = getProject("Monoblok", { state }).sheet("Floor");
const lens = flight.object("Camera", {
  turn: types.number(38, { range: [-180, 180], label: "Turn (az)" }),
  tilt: types.number(62, { range: [2, 90], label: "Tilt (pol)" }),
  distance: types.number(4.1, { range: [1, 10], label: "Distance (dist)" }),
});

function Flight() {
  const camera = useThree((three) => three.camera);
  useEffect(() => {
    void flight.project.ready.then(() => flight.sequence.play({ iterationCount: Infinity, direction: "alternate" }));
    return lens.onValuesChange(({ turn, tilt, distance }) => {
      camera.position.setFromSphericalCoords(distance, MathUtils.degToRad(tilt), MathUtils.degToRad(turn));
      camera.lookAt(0, 0, 0);
    });
  }, [camera]);
  return null;
}

show(
  <Studio>
    <Flight />
  </Studio>,
);
