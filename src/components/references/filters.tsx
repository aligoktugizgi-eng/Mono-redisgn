"use client";

import clsx from "clsx";
import { useMemo, type RefObject } from "react";
import { SearchIcon } from "@/components/ui/icons";
import { Container } from "@/components/ui/section";
import { Select } from "@/components/ui/select";
import type { ReferencesText } from "@/content/references";
import { formatNumber } from "@/lib/numbers";
import { cities, countKinds, noPicks, recorded, type Picks } from "@/lib/project-search";
import { categoryIds, type Category } from "@/lib/projects";
import type { Locale } from "@/lib/routes";

interface FiltersProps {
  /** The search field and the lists, each named after what it sets. */
  fields: RefObject<HTMLDivElement | null>;
  locale: Locale;
  text: ReferencesText["list"];
  kinds: Record<Category, string>;
  systems: Record<string, { name: string }>;
  picks: Picks;
  pick: (change: Partial<Picks>) => void;
  found: number;
}

export function Filters({ fields, locale, text, kinds, systems, picks, pick, found }: FiltersProps) {
  const counts = useMemo(() => countKinds(picks), [picks]);
  const all = [...counts.values()].reduce((sum, count) => sum + count, 0);
  const { query, category, city, status, system, sort } = picks;
  const filtered = Boolean(query || category || city || status || system);

  const chip = (id: Category | "", name: string, count: number) => (
    <li key={id} className="shrink-0">
      <button
        type="button"
        aria-pressed={category === id}
        onClick={() => pick({ category: id })}
        className={clsx(
          "flex min-h-11 items-center gap-2 rounded-cut border px-4 text-small font-medium whitespace-nowrap transition-colors",
          category === id ? "border-soft bg-soft text-jet" : "border-line-strong text-muted hover:border-control hover:text-soft",
          !count && category !== id && "opacity-40",
        )}
      >
        {name}
        <span className={clsx("tabular-nums", category === id ? "text-jet/65" : "text-muted")}>{formatNumber(count, locale)}</span>
      </button>
    </li>
  );

  return (
    <section id="list" aria-labelledby="list-title" className="pt-section">
      <Container>
        <h2 id="list-title" className="mb-8 text-h2 lg:mb-10">
          {text.title}
        </h2>
        <div ref={fields} role="search" className="grid gap-5 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
          <label className="relative block">
            <span className="mb-2 block text-small text-muted">{text.search}</span>
            <SearchIcon className="pointer-events-none absolute start-4 bottom-3.5 text-muted" />
            <input
              type="search"
              name="query"
              value={query}
              onChange={(event) => pick({ query: event.target.value })}
              placeholder={text.searchHint}
              autoComplete="off"
              enterKeyHint="search"
              className="block min-h-12 w-full appearance-none rounded-cut border border-line-strong bg-jet-soft ps-12 pe-4 text-base text-soft transition-colors placeholder:text-muted hover:border-control focus:border-soft"
            />
          </label>
          <div className="grid grid-cols-2 gap-5 lg:contents">
            <Select name="city" label={text.city} value={city} onChange={(event) => pick({ city: event.target.value })} options={[["", text.allCities], ...cities.map((name): [string, string] => [name, name])]} />
            <Select
              name="status"
              label={text.status}
              value={status}
              onChange={(event) => pick({ status: event.target.value as Picks["status"] })}
              options={[
                ["", text.anyStatus],
                ["done", text.completed],
                ["ongoing", text.ongoing],
              ]}
            />
            <Select
              name="system"
              label={text.work}
              value={system}
              onChange={(event) => pick({ system: event.target.value as Picks["system"] })}
              options={[["", text.anyWork], ...recorded.map((key): [string, string] => [key, systems[key]!.name])]}
            />
            <Select
              name="sort"
              label={text.sort}
              value={sort}
              onChange={(event) => pick({ sort: event.target.value as Picks["sort"] })}
              options={[
                ["number", text.byNumber],
                ["area", text.byArea],
                ["name", text.byName],
              ]}
            />
          </div>
        </div>
        <ul
          aria-label={text.category}
          className="strip -mx-gutter mt-6 flex gap-2 overflow-x-auto overscroll-x-contain px-gutter max-lg:snap-x lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0"
        >
          {chip("", text.allCategories, all)}
          {categoryIds.map((id) => chip(id, kinds[id], counts.get(id) ?? 0))}
        </ul>
        <div className="mt-8 flex min-h-11 flex-wrap items-center justify-between gap-x-6">
          <p aria-live="polite" className="text-lead">
            {text.found.replace("{n}", formatNumber(found, locale))}
          </p>
          {filtered && (
            <button type="button" onClick={() => pick({ ...noPicks, sort })} className="min-h-11 font-medium link-line">
              {text.reset}
            </button>
          )}
        </div>
      </Container>
    </section>
  );
}
