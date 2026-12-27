"use client";

import { useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/section";
import type { ReferencesText } from "@/content/references";
import { formatArea } from "@/lib/numbers";
import { noPicks, type Picks } from "@/lib/project-search";
import { placeOf, type Category, type Project } from "@/lib/projects";
import type { Locale } from "@/lib/routes";

const step = 30;

interface ProjectListProps {
  locale: Locale;
  text: ReferencesText["list"];
  kinds: Record<Category, string>;
  projects: Project[];
  picks: Picks;
  pick: (change: Partial<Picks>) => void;
  onOpen: (project: number) => void;
}

/** One line for each project. The bright part of the line below it is as long as one side of its floor, to scale. */
export function ProjectList({ locale, text, kinds, projects, picks, pick, onOpen }: ProjectListProps) {
  const [limit, setLimit] = useState(step);
  const [before, setBefore] = useState(picks);
  if (before !== picks) {
    setBefore(picks);
    setLimit(step);
  }
  const widest = Math.sqrt(Math.max(1, ...projects.map(({ area }) => area)));

  return (
    <section aria-labelledby="list-title" className="pt-4 pb-section">
      <Container>
        {projects.length ? (
          <ol className="border-t border-line">
            {projects.slice(0, limit).map((project) => {
              const { n, name, area, category, ongoing } = project;
              return (
                <li key={n}>
                  <a
                    href={`?project=${n}`}
                    style={{ "--side": Math.sqrt(area) / widest } as CSSProperties}
                    onClick={(event) => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                      event.preventDefault();
                      onOpen(n);
                    }}
                    className="group/row relative grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 border-b border-line py-4.5 transition-colors duration-200 before:absolute before:inset-x-0 before:-bottom-px before:h-px before:origin-left before:scale-x-(--side) before:bg-control before:transition-colors hover:bg-jet-soft hover:before:bg-soft focus-visible:outline-offset-[-3px] lg:grid-cols-[3.5rem_1.5fr_1fr_1fr_7.5rem] rtl:before:origin-right"
                  >
                    <span className="text-small text-muted tabular-nums max-lg:hidden">{n}</span>
                    <span className="text-[1.125rem] leading-snug font-medium lg:text-h3">{name}</span>
                    <span className="text-small text-muted max-lg:order-last max-lg:col-span-2 lg:text-base">
                      {placeOf(project)}
                      {ongoing && <span className="ms-3 text-soft">{text.ongoing}</span>}
                    </span>
                    <span className="text-muted max-lg:hidden">{kinds[category]}</span>
                    <span className="text-end tabular-nums">{area > 0 && formatArea(area, locale)}</span>
                  </a>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="border-y border-line py-16">
            <p className="text-h3">{text.none}</p>
            <p className="mt-2 text-muted">{text.noneHint}</p>
            <Button variant="secondary" className="mt-7" onClick={() => pick(noPicks)}>
              {text.reset}
            </Button>
          </div>
        )}
        {projects.length > limit && (
          <div className="mt-10 flex justify-center">
            <Button variant="secondary" size="lg" onClick={() => setLimit(limit + step * 2)}>
              {text.more}
            </Button>
          </div>
        )}
      </Container>
    </section>
  );
}
