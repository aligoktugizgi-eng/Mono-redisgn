// Hairline: line figures that answer the pointer. "exploded" opens four layers, "terrain" raises pillars.
import { exploded, terrain } from "@lucasmarkes/hairline";
import { show } from "../bench";

show(
  <div style={{ display: "flex", flexWrap: "wrap", gap: "3rem" }}>
    {[exploded, terrain].map((figure, i) => (
      <div key={i} style={{ width: 360 }} ref={(element) => { if (element) return figure(element, { theme: "dark" }).destroy; }} />
    ))}
  </div>,
);
