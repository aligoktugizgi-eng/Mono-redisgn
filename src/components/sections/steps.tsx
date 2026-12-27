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
        <Deck photos={photos} active={active} sizes="(min-width: 64rem) 45vw, 100vw" className="h-full lg:sticky lg:top-28 lg:h-[min(70svh,40rem)] lg:rounded-cut" />
      </div>
      <ol ref={list} className="lg:py-[12svh]">
        {items.map(([title, text], i) => (
          <li
            key={title}
            className={clsx(
              "relative grid grid-cols-[2.75rem_1fr] py-9 transition-opacity duration-500 lg:py-12",
              "before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-line-strong first:before:hidden",
              i === active ? "opacity-100" : "lg:opacity-45",
            )}
          >
            <span aria-hidden="true" className="pt-1 text-small text-muted tabular-nums lg:pt-2">
              {i + 1}
            </span>
            <div>
              <h3 className="text-h3 lg:text-h2">{title}</h3>
              <p className="mt-3 text-muted lg:text-lead">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
