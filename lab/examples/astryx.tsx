// Astryx: how a careful number field behaves (units, limits, errors). Its look is not ours.
import "@astryxdesign/core/astryx.css";
import { Button, NumberInput } from "@astryxdesign/core";
import { useState } from "react";
import { show } from "../bench";

function Area() {
  const [area, setArea] = useState<number | null>(12000);
  return (
    <div style={{ display: "grid", gap: "1rem", width: 320 }}>
      <NumberInput label="Floor area in m²" min={1} max={500000} value={area} onChange={setArea} />
      <Button label="Continue" onClick={() => {}} />
    </div>
  );
}

show(<Area />);
