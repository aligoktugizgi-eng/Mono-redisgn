import clsx from "clsx";
import { systemIds, type SystemId } from "@/lib/floor-systems";

interface SampleProps {
  system: SystemId;
  /** Layer of the system, counted from the surface down. */
  row: number;
  className?: string;
}

/** A cut of the real material, from one sheet of sixteen. */
export function Sample({ system, row, className }: SampleProps) {
  return (
    <span
      aria-hidden="true"
      className={clsx("block shrink-0 rounded-cut border border-line-strong bg-[url(/images/floor-samples.webp)] bg-[length:400%_400%]", className)}
      style={{
        backgroundPosition: `${(row / 3) * 100}% ${(systemIds.indexOf(system) / (systemIds.length - 1)) * 100}%`,
      }}
    />
  );
}
