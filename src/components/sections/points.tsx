import type { CSSProperties } from "react";

/** Properties in running type. They light up one after another as they are scrolled past, see data-track. */
export function Points({ items }: { items: string[] }) {
  return (
    <ul data-track className="flex max-w-6xl flex-wrap gap-x-[0.55em] gap-y-1 text-h2 lg:text-h1">
      {items.map((item, i) => (
        <li
          key={item}
          style={{ "--at": i / items.length } as CSSProperties}
          className="flex items-baseline gap-[0.55em] font-[560] opacity-[clamp(0.18,(var(--p,1)-var(--at))*9+0.18,1)] [font-stretch:112%] not-last:after:h-[0.62em] not-last:after:w-px not-last:after:bg-line-strong"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}
