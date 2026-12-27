import clsx from "clsx";
import type { ComponentPropsWithoutRef } from "react";
import { ChevronIcon } from "./icons";

interface SelectProps extends ComponentPropsWithoutRef<"select"> {
  label: string;
  options: [value: string, name: string][];
}

/** The browser's own list, which phones show as a wheel. */
export function Select({ label, options, className, ...props }: SelectProps) {
  return (
    <label className={clsx("relative block", className)}>
      <span className="mb-2 block text-small text-muted">{label}</span>
      <select
        className="block min-h-12 w-full cursor-pointer appearance-none truncate rounded-cut border border-line-strong bg-jet-soft ps-4 pe-10 text-base text-soft transition-colors hover:border-control focus:border-soft"
        {...props}
      >
        {options.map(([value, name]) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </select>
      <ChevronIcon className="pointer-events-none absolute end-3 bottom-3.5 text-muted" />
    </label>
  );
}
