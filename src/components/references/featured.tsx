"use client";

import clsx from "clsx";
import { useRef } from "react";
import { Lamp, Reveal } from "@/components/motion/marks";
import { Facts } from "@/components/ui/facts";
import { ArrowIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { Container } from "@/components/ui/section";
import type { ReferencesText } from "@/content/references";
import { formatArea } from "@/lib/numbers";
import { placeOf, projects } from "@/lib/projects";
import type { Locale } from "@/lib/routes";

export interface FeaturedProject {
  photo: string;
  name: string;
  /** Numbers in the list. Empty where the list does not hold it. */
  entries: number[];
}

interface FeaturedProps {
  locale: Locale;
  text: ReferencesText["featured"] & { previous: string; next: string };
  items: FeaturedProject[];
  onOpen: (project: number) => void;
}

/** The pictured projects as a strip of wide pictures. It is swiped, or moved with the two arrows. */
export function Featured({ locale, text, items, onOpen }: FeaturedProps) {
  const strip = useRef<HTMLUListElement>(null);
  const move = (step: 1 | -1) => {
    const list = strip.current;
    const first = list?.children[0] as HTMLElement | undefined;
    if (!list || !first) return;
    const ahead = getComputedStyle(list).direction === "rtl" ? -1 : 1;
    list.scrollBy({ left: step * ahead * (first.offsetWidth + 3), behavior: "smooth" });
  };

  return (
    <section aria-labelledby="featured" className="overflow-hidden py-section-tight">
      <Container>
        <Reveal className="mb-8 flex items-end justify-between gap-6 lg:mb-10">
          <h2 id="featured" data-reveal="lines" className="text-h2">
            {text.title}
          </h2>
          <div className="flex gap-1 max-md:hidden">
            {([-1, 1] as const).map((step) => (
              <button
                key={step}
                type="button"
                aria-label={step < 0 ? text.previous : text.next}
                onClick={() => move(step)}
                className="grid size-12 place-items-center rounded-cut border border-line-strong text-muted transition-colors hover:border-control hover:text-soft"
              >
                <ArrowIcon className={step < 0 ? "rotate-180" : undefined} />
              </button>
            ))}
          </div>
        </Reveal>
      </Container>
      <ul
        ref={strip}
        className="strip flex snap-x snap-mandatory gap-[3px] overflow-x-auto overscroll-x-contain px-edge scroll-px-edge"
      >
        {items.map(({ photo, name, entries }) => {
          const main = projects.find((project) => project.n === entries[0]);
          const content = (
            <>
              <Photo name={photo} sizes="(min-width: 64rem) 66vw, 150vw" className="-z-20" />
              <Lamp className="-z-15" />
              <span aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-jet/95 via-jet/25 via-45% to-transparent" />
              <span className="flex w-full items-end justify-between gap-6">
                <span>
                  <span className="block text-h3 font-[560] [font-stretch:112%] lg:text-h2">{name}</span>
                  {main && (
                    <span className="mt-1.5 block text-soft/75">
                      <Facts items={[placeOf(main), entries.length === 1 && main.area > 0 && formatArea(main.area, locale)]} />
                    </span>
                  )}
                </span>
                {main && <ArrowIcon className="mb-1 shrink-0 text-muted transition-colors duration-300 group-hover/shot:text-soft lg:mb-3" />}
              </span>
            </>
          );
          const frame = "group/shot relative isolate flex h-[min(64svh,30rem)] w-full items-end overflow-hidden p-6 text-start sm:p-7 lg:h-[min(70svh,38rem)] lg:p-9";
          return (
            <li key={photo} className="w-[82vw] shrink-0 snap-start overflow-hidden rounded-cut sm:w-[70vw] lg:w-[min(62vw,58rem)]">
              {main ? (
                <a
                  href={`?project=${main.n}`}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                    event.preventDefault();
                    onOpen(main.n);
                  }}
                  className={clsx(frame, "focus-visible:outline-offset-[-4px]")}
                >
                  {content}
                </a>
              ) : (
                <div className={frame}>{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
