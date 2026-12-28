"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { ArrowIcon, CloseIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import type { ReferencesText } from "@/content/references";
import { formatArea, formatNumber } from "@/lib/numbers";
import { placeOf, projects, type Category, type Project } from "@/lib/projects";
import type { Locale } from "@/lib/routes";
import type { FeaturedProject } from "./featured";
import { pitch, ScaleFloor } from "./scale-floor";

interface ProjectSheetProps {
  locale: Locale;
  text: ReferencesText;
  kinds: Record<Category, string>;
  featured: FeaturedProject[];
  systems: Record<string, { name: string; href: string }>;
  contact: string;
  /** The project shown. It stays while the sheet closes. */
  n?: number;
  open: boolean;
  /** What the arrows leaf through. */
  among: Project[];
  onOpen: (project: number) => void;
  onClose: () => void;
}

/** The same kind of site, closest in size. */
const similarTo = (project: Project) =>
  projects
    .filter(({ category, name, area }) => category === project.category && name !== project.name && area > 0)
    .sort((a, b) => Math.abs(a.area - project.area) - Math.abs(b.area - project.area))
    .slice(0, 4);

export function ProjectSheet({ locale, text, kinds, featured, systems, contact, n, open, among, onOpen, onClose }: ProjectSheetProps) {
  const sheet = useRef<HTMLDialogElement>(null);
  const project = projects.find((item) => item.n === n);
  const { sheet: words, list } = text;

  useEffect(() => {
    if (open) sheet.current?.showModal();
    else sheet.current?.close();
  }, [open]);

  useEffect(() => {
    sheet.current?.scrollTo(0, 0);
  }, [n]);

  const picture = featured.find(({ entries }) => n && entries.includes(n));
  const others = (picture?.entries ?? []).map((entry) => projects.find((item) => item.n === entry)).filter((item) => item !== undefined);
  const order = among.some((item) => item.n === n) ? among : projects;
  const at = order.findIndex((item) => item.n === n);

  const row = (item: Project) => (
    <li key={item.n}>
      <button
        type="button"
        onClick={() => onOpen(item.n)}
        aria-current={item.n === n || undefined}
        className="grid w-full grid-cols-[1fr_auto] items-baseline gap-x-5 border-t border-line py-3.5 text-start transition-colors hover:text-soft aria-[current]:text-soft aria-[current]:before:hidden"
      >
        <span className={item.n === n ? "font-medium" : "text-soft/80"}>{item.name}</span>
        <span className="text-small text-muted tabular-nums">{item.area > 0 && formatArea(item.area, locale)}</span>
      </button>
    </li>
  );
  const fact = (name: string, value: ReactNode) => (
    <div className="border-t border-line py-4 last:odd:col-span-2">
      <dt className="text-small text-muted">{name}</dt>
      <dd className="mt-1">{value}</dd>
    </div>
  );

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- Escape closes it too
    <dialog
      ref={sheet}
      data-lenis-prevent
      aria-labelledby="project-name"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="side-sheet fixed inset-y-0 start-auto end-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-jet-soft text-soft md:w-[min(46rem,92vw)]"
    >
      {project && (
        <article key={project.n}>
          <div className="relative isolate">
            {picture ? (
              <div className="relative aspect-16/10 max-h-[46svh] w-full overflow-hidden">
                <Photo name={picture.photo} sizes="(min-width: 48rem) 46rem, 160vw" eager className="animate-settle" />
                <div className="absolute inset-0 bg-linear-to-t from-jet-soft via-transparent to-jet/40" />
              </div>
            ) : (
              <div className="h-20" />
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={words.close}
              className="press fixed end-[max(1rem,env(safe-area-inset-right))] top-4 z-10 grid size-12 place-items-center rounded-cut bg-jet/80 text-soft backdrop-blur-md hover:bg-navy-2 active:bg-navy-3"
            >
              <CloseIcon />
            </button>
          </div>

          <div className="animate-focus px-gutter pb-10 md:px-10">
            <h2 id="project-name" className="max-w-xl pt-2 text-h2">
              {project.name}
            </h2>
            <dl className="mt-8 grid grid-cols-2 gap-x-8">
              {fact(words.place, placeOf(project) || "")}
              {fact(words.area, project.area ? formatArea(project.area, locale) : <span className="text-muted">{words.noArea}</span>)}
              {fact(words.kind, kinds[project.category])}
              {fact(words.status, project.ongoing ? list.ongoing : list.completed)}
              {project.system &&
                fact(
                  words.system,
                  <Link href={systems[project.system]!.href} className="link-line">
                    {systems[project.system]!.name}
                  </Link>,
                )}
              {fact(words.entry, <span className="tabular-nums">{project.n}</span>)}
            </dl>

            {project.area > 0 && (
              <section className="mt-8 border-t border-line pt-6">
                <h3 className="text-h3">{words.scale}</h3>
                <ScaleFloor area={project.area} label={words.square.replace("{m}", formatNumber(Math.round(Math.sqrt(project.area)), locale))} className="mt-6" />
                <p className="mt-6 text-muted">
                  {words.square.replace("{m}", formatNumber(Math.round(Math.sqrt(project.area)), locale))}{" "}
                  {project.area >= pitch.length * pitch.width &&
                    `${words.pitches.replace("{n}", formatNumber(Math.round((project.area / (pitch.length * pitch.width)) * 10) / 10, locale))} (105 × 68 m).`}
                </p>
              </section>
            )}

            {others.length > 1 && (
              <section className="mt-10">
                <h3 className="mb-4 text-h3">{words.parts}</h3>
                <ul>{others.map(row)}</ul>
              </section>
            )}
            <section className="mt-10">
              <h3 className="mb-4 text-h3">{words.similar}</h3>
              <ul>{similarTo(project).map(row)}</ul>
            </section>

            <div className="mt-10">
              <ButtonLink href={`${contact}?project=${project.n}`} size="lg" arrow className="w-full sm:w-auto">
                {words.ask}
              </ButtonLink>
            </div>
          </div>

          <nav className="sticky bottom-0 grid grid-cols-2 gap-[3px] bg-line">
            {([-1, 1] as const).map((step) => {
              const other = order[(at + step + order.length) % order.length]!;
              return (
                <button
                  key={step}
                  type="button"
                  onClick={() => onOpen(other.n)}
                  className={`press-slab flex min-h-16 items-center gap-4 bg-jet-raised px-gutter md:px-10 ${step > 0 ? "justify-end text-end" : "text-start"}`}
                >
                  {step < 0 && <ArrowIcon className="shrink-0 rotate-180 text-muted" />}
                  <span className="min-w-0">
                    <span className="sr-only">{step < 0 ? words.previous : words.next}: </span>
                    <span className="line-clamp-2 text-small">{other.name}</span>
                  </span>
                  {step > 0 && <ArrowIcon className="shrink-0 text-muted" />}
                </button>
              );
            })}
          </nav>
        </article>
      )}
    </dialog>
  );
}
