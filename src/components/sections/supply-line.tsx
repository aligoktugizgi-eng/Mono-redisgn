import type { CSSProperties } from "react";
import type { Entry } from "@/content/types";

/** Points on one line, which is drawn through them as they are scrolled past: across on a wide screen, down on a phone. */
export function SupplyLine({ items }: { items: Entry[] }) {
  return (
    <ul data-track className="relative grid gap-y-10 lg:auto-cols-fr lg:grid-flow-col lg:gap-x-10">
      <li aria-hidden="true" className="absolute inset-y-2 start-[3.5px] w-px bg-line lg:inset-x-0 lg:top-[3.5px] lg:h-px lg:w-auto">
        <span className="block size-full origin-top scale-y-(--p,1) bg-soft lg:origin-left lg:scale-x-(--p,1) lg:scale-y-100 rtl:lg:origin-right" />
      </li>
      {items.map(([title, text], i) => (
        <li
          key={title}
          style={{ "--at": i / items.length } as CSSProperties}
          className="relative ps-9 opacity-[clamp(0.25,(var(--p,1)-var(--at))*8+0.25,1)] lg:ps-0 lg:pt-12"
        >
          <span aria-hidden="true" className="absolute start-0 top-2 size-2 rounded-full bg-soft lg:top-0" />
          <h3 className="text-h3">{title}</h3>
          <p className="mt-3 max-w-prose text-muted">{text}</p>
        </li>
      ))}
    </ul>
  );
}
