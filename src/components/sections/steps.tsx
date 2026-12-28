"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { Deck } from "@/components/ui/deck";
import type { Entry } from "@/content/types";

interface StepsProps {
  items: Entry[];
  /** One for each step, see Photo. */
  photos: string[];
}

/** Work in its order. A picture stays in view and changes with the step that passes the middle of the window. */
export function Steps({ items, photos }: StepsProps) {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) if (isIntersecting) setActive([...(list.current?.children ?? [])].indexOf(target));
      },
      // A line across the window, a little below its middle because the picture covers the top of a phone.
      { rootMargin: "-58% 0px -41% 0px" },
    );
    for (const step of list.current?.children ?? []) observer.observe(step);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="grid gap-x-16 lg:grid-cols-2">
      <div className="max-lg:sticky max-lg:top-header max-lg:z-10 max-lg:-mx-gutter max-lg:h-[34svh] max-lg:bg-jet lg:h-full">
        <Deck photos={photos} active={active} sizes="(min-width: 64rem) 80vw, 130vw" className="h-full lg:sticky lg:top-28 lg:h-[min(70svh,40rem)] lg:rounded-cut" />
      </div>
      <ol ref={list} className="lg:py-[12svh]">
        {items.map(([title, text], i) => (
          <li
            key={title}
            className="relative grid grid-cols-[2.75rem_1fr] py-9 before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-line-strong first:before:hidden lg:py-12"
          >
            <span aria-hidden="true" className="pt-1 text-small text-muted tabular-nums lg:pt-2">
              {i + 1}
            </span>
            <div className="min-w-0">
              {/* The step in the picture stands out by being brighter. The others stay readable. */}
              <h3 className={clsx("text-h3 transition-colors duration-500 lg:text-h2", i !== active && "lg:text-muted/80")}>{title}</h3>
              <p className={clsx("mt-3 text-muted transition-colors duration-500 lg:text-lead", i === active ? "lg:text-soft/85" : "lg:text-muted/80")}>
                {text}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
