// Motion: slabs that can be dragged and swing back with the speed of the hand.
import { motion } from "motion/react";
import { show } from "../bench";

show(
  <div style={{ display: "grid", gap: 3, width: 320 }}>
    {["Sealing coat", "Epoxy resin", "Quartz", "Primer"].map((name, i) => (
      <motion.div
        key={name}
        drag="y"
        dragSnapToOrigin
        dragTransition={{ bounceStiffness: 200, bounceDamping: 22 }}
        initial={{ opacity: 0, y: -60 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 140, damping: 20, delay: [0.24, 0.15, 0.07, 0][i] }}
        style={{ padding: "0.9rem 1.25rem", borderRadius: 2, background: "#0f0f0f", cursor: "grab" }}
      >
        {name}
      </motion.div>
    ))}
  </div>,
);
