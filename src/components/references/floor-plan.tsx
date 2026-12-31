"use client";

import clsx from "clsx";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FilmStage } from "@/components/three/film-stage";
import type { FilmProps } from "@/components/three/film";
import { framings, isUpright, LOW, type Framing } from "@/components/three/plan/framing";
import { Button } from "@/components/ui/button";
import { Facts } from "@/components/ui/facts";
import { ArrowIcon } from "@/components/ui/icons";
import { Source, Sources } from "@/components/ui/picture";
import { Container } from "@/components/ui/section";
import type { ReferencesText } from "@/content/references";
import { around, layPlan } from "@/lib/floor-plan";
import { formatArea, formatNumber } from "@/lib/numbers";
import { planPicture } from "@/lib/opening-picture";
import { noPicks, type Picks } from "@/lib/project-search";
import { placeOf, type Category, type Project } from "@/lib/projects";
import type { Locale } from "@/lib/routes";

const PlanScene = dynamic(() => import("@/components/three/plan/plan-scene"), { ssr: false });

/** How much of the section has to be in view before the floor is laid. */
const SHARE = 0.35;

interface FloorPlanProps {
  locale: Locale;
  text: ReferencesText["plan"];
  /** "{n} projects" */
  count: string;
  kinds: Record<Category, string>;
  picks: Picks;
  pick: (change: Partial<Picks>) => void;
  found: Project[];
  /** The project that is open in the sheet. */
  open?: number;
  onOpen: (project: number) => void;
}

const still = planPicture();

/**
 * Every floor in the list as one slab, all to the same scale. From afar the kinds of site are pressed, from close by the
 * projects. It always shows what the search below has found.
 */
export function FloorPlan({ locale, text, count, kinds, picks, pick, found, open, onOpen }: FloorPlanProps) {
  const section = useRef<HTMLElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const note = useRef<HTMLParagraphElement>(null);
  /** Undefined until the section is near. */
  const [framing, setFraming] = useState<Framing>();
  const plan = useMemo(() => framing && layPlan(...framing.floor, locale === "ar"), [framing, locale]);
  const [ready, setReady] = useState(false);
  const [entered, setEntered] = useState<"now" | "late">();
  const [over, setOver] = useState<number | null>(null);

  const { query, category, city, status, system } = picks;
  const filtered = Boolean(query.trim() || category || city || status || system);
  const picked = useMemo(() => (filtered ? new Set(found.map(({ n }) => n)) : null), [filtered, found]);
  const frame = useMemo(() => {
    const plots = plan?.slabs.filter(({ project }) => picked?.has(project.n)) ?? [];
    return plots.length ? around(plots) : null;
  }, [plan, picked]);

  // Nothing is loaded until the plan is less than a screen away.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.findLast(({ isIntersecting }) => isIntersecting);
        if (!entry) return;
        const { width, height } = entry.boundingClientRect;
        setFraming(isUpright(width, height) ? framings.tall : matchMedia(LOW).matches ? framings.low : framings.wide);
        observer.disconnect();
      },
      { rootMargin: "100%" },
    );
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (entered) return;
    const observer = new IntersectionObserver((entries) => entries.some(({ isIntersecting }) => isIntersecting) && setEntered(ready ? "now" : "late"), { threshold: SHARE });
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, [ready, entered]);

  const slab = over === null ? undefined : plan?.slabs[over];
  const lifted = useMemo(() => {
    if (!plan) return [];
    const { slabs } = plan;
    if (open) return slabs.flatMap(({ project }, i) => (project.n === open ? [i] : []));
    if (over === null) return [];
    return filtered ? [over] : slabs.flatMap(({ project }, i) => (project.category === slabs[over]!.project.category ? [i] : []));
  }, [plan, open, over, filtered]);

  const projectsIn = (n: number) => count.replace("{n}", formatNumber(n, locale));
  const areaOf = useCallback(({ area }: Project) => (area ? formatArea(area, locale) : ""), [locale]);
  const onTap = (at: number) => {
    const { project } = plan!.slabs[at]!;
    if (filtered) onOpen(project.n);
    else pick({ category: project.category });
    setOver(null);
  };

  const scene = (film: FilmProps) => (
    <PlanScene
      {...film}
      onReady={() => {
        film.onReady();
        setReady(true);
      }}
      onLost={() => {
        film.onLost();
        setReady(false);
      }}
      {...{ plan: plan!, framing: framing!, kinds, areaOf, picked, frame, lifted, entered, words, note, onTap }}
      onHover={setOver}
    />
  );

  return (
    <section
      ref={section}
      aria-labelledby="plan"
      className="relative isolate h-[min(100svh,46rem)] min-h-[34rem] overflow-hidden lg:h-[min(100svh,max(58rem,48vw))]"
    >
      {/* A window wider than the picture shows a slice of it. A narrower one shows the whole floor, with black above and below it. */}
      <picture className="absolute inset-0 -z-10 [container-type:size] rtl:-scale-x-100">
        <Source image={still.low} media={LOW} />
        <Sources picture={still} media="(min-width: 48rem)" />
        {/* eslint-disable-next-line @next/next/no-img-element -- next/image cannot switch pictures by screen */}
        <img
          {...still.tall}
          alt=""
          className="absolute top-1/2 size-full -translate-y-1/2 object-cover md:[@container_(max-aspect-ratio:8/5)]:h-auto md:[@container_(max-aspect-ratio:8/5)]:mask-[linear-gradient(transparent,black_10%,black_90%,transparent)] low:[@container_(max-aspect-ratio:2/1)]:h-auto low:[@container_(max-aspect-ratio:2/1)]:mask-[linear-gradient(transparent,black_10%,black_90%,transparent)]"
        />
      </picture>
      {plan && (
        <div className="absolute inset-0 -z-10">
          <FilmStage mirror={false}>{scene}</FilmStage>
        </div>
      )}
      <div
        hidden
        data-film-surface
        role="group"
        aria-label={text.surface}
        tabIndex={0}
        className="absolute inset-0 cursor-grab touch-pan-y select-none focus-visible:outline-offset-[-6px] active:cursor-grabbing"
      />

      <Container className="pointer-events-none relative">
        <div ref={words} className="max-w-md pt-6 lg:pt-10">
          <h2 id="plan" className="text-h2">
            {text.title}
          </h2>
          <div className="mt-3 grid *:col-start-1 *:row-start-1 lg:mt-4">
            <p className={clsx("text-muted transition-opacity duration-500 lg:max-w-[18.5rem]", ready && filtered && "opacity-0")}>
              {text.text}
              {ready && <span className="animate-focus lg:hidden"> {text.hint}</span>}
            </p>
            {ready && filtered && (
              <div className="animate-focus">
                <p className="text-lead">
                  {category && <span className="block">{kinds[category]}</span>}
                  <span className={clsx("tabular-nums", category && "text-muted")}>{projectsIn(found.length)}</span>
                </p>
                <Button
                  variant="secondary"
                  className="pointer-events-auto mt-4 bg-jet/70 backdrop-blur-sm"
                  onClick={() => pick({ ...noPicks, sort: picks.sort })}
                >
                  <ArrowIcon className="shrink-0 rotate-180" />
                  {text.back}
                </Button>
              </div>
            )}
          </div>
        </div>
      </Container>

      {ready && (
        // On wide screens the hint stands in the free corner, because under the text it would run over the slabs.
        <Container
          className={clsx(
            "pointer-events-none absolute inset-x-0 bottom-24 hidden transition-opacity duration-500 lg:block",
            filtered && "opacity-0",
          )}
        >
          <p className="ms-auto max-w-[17rem] animate-focus text-muted">{text.hint}</p>
        </Container>
      )}

      <p
        ref={note}
        aria-hidden="true"
        className={clsx(
          "pointer-events-none absolute top-0 left-0 w-max max-w-[min(20rem,80vw)] transition-opacity duration-200",
          slab && !open ? "opacity-100" : "opacity-0",
        )}
      >
        <span className="mb-3 block rounded-cut border border-line-strong bg-jet/90 px-4 py-2.5 text-center text-small backdrop-blur-sm">
          {slab && (
            <>
              <span className="block font-medium">{filtered ? slab.project.name : kinds[slab.project.category]}</span>
              <span className="block text-muted tabular-nums">
                {filtered ? <Facts items={[placeOf(slab.project), areaOf(slab.project)]} /> : projectsIn(lifted.length)}
              </span>
            </>
          )}
        </span>
      </p>
    </section>
  );
}
