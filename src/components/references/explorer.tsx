"use client";

import { useMemo, useState } from "react";
import type { ReferencesText } from "@/content/references";
import type { Category } from "@/lib/projects";
import { search } from "@/lib/project-search";
import type { Locale } from "@/lib/routes";
import { Featured, type FeaturedProject } from "./featured";
import { Filters } from "./filters";
import { FloorPlan } from "./floor-plan";
import { ProjectList } from "./project-list";
import { ProjectSheet } from "./project-sheet";
import { useExplorer } from "./use-explorer";

export interface ExplorerProps {
  locale: Locale;
  text: ReferencesText;
  kinds: Record<Category, string>;
  featured: FeaturedProject[];
  /** Names of the services, for projects whose name records one. */
  systems: Record<string, { name: string; href: string }>;
  contact: string;
}

/** All references: the pictured ones, all floors on one plan, the list with its search, and every project in detail. */
export function Explorer({ locale, text, kinds, featured, systems, contact }: ExplorerProps) {
  const { fields, picks, pick, open, show, close } = useExplorer();
  const found = useMemo(() => search(picks), [picks]);
  // Keeps the last one in the sheet while it closes.
  const [last, setLast] = useState(open);
  if (open && open !== last) setLast(open);

  return (
    <>
      <Featured locale={locale} text={{ title: text.featured, previous: text.sheet.previous, next: text.sheet.next }} items={featured} onOpen={show} />
      <FloorPlan
        locale={locale}
        text={text.plan}
        count={text.list.found}
        kinds={kinds}
        picks={picks}
        pick={pick}
        found={found}
        open={open}
        onOpen={show}
      />
      <Filters fields={fields} locale={locale} text={text.list} kinds={kinds} systems={systems} picks={picks} pick={pick} found={found.length} />
      <ProjectList locale={locale} text={text.list} kinds={kinds} projects={found} picks={picks} pick={pick} onOpen={show} />
      <ProjectSheet
        locale={locale}
        text={text}
        kinds={kinds}
        featured={featured}
        systems={systems}
        contact={contact}
        n={last}
        open={Boolean(open)}
        among={found}
        onOpen={show}
        onClose={close}
      />
    </>
  );
}
