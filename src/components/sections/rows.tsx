import clsx from "clsx";
import type { ReactNode } from "react";
import { Reveal } from "@/components/motion/marks";
import type { Entry } from "@/content/types";

interface RowsProps {
  items: Entry[];
  /** Numbered, where the order says something. */
  numbered?: boolean;
  /** Below the text of a row. */
  extra?: (index: number) => ReactNode;
  className?: string;
}

/** Entries in full-width rows, each under a line of its own: the name on the reading side, the text beside it. */
export function Rows({ items, numbered, extra, className }: RowsProps) {
  const List = numbered ? "ol" : "ul";
  return (
    <List className={className}>
      {items.map(([title, text], i) => (
        <li key={title}>
          <Reveal className="group/row relative grid gap-x-10 gap-y-3 py-7 lg:grid-cols-[1fr_1.1fr] lg:py-9">
            <div data-reveal="rule" className="absolute inset-x-0 top-0 h-px bg-line-strong" />
            <div className="flex items-baseline gap-5">
              {numbered && (
                <span data-reveal aria-hidden="true" className="w-7 shrink-0 text-small text-muted tabular-nums">
                  {i + 1}
                </span>
              )}
              <h3 data-reveal className="text-h3 lg:text-h2">
                {title}
              </h3>
            </div>
            <div className={clsx("text-muted lg:text-lead", numbered && "max-lg:ps-12")}>
              <p data-reveal>{text}</p>
              {extra && <div data-reveal>{extra(i)}</div>}
            </div>
          </Reveal>
        </li>
      ))}
    </List>
  );
}
