"use client";

import clsx from "clsx";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Quiet } from "@/components/three/quiet";
import { buttonStyles } from "@/components/ui/button";
import { layerIds, type FloorText, type LayerId } from "@/lib/floor-layers";
import { detectQuality, type Quality } from "@/lib/three-support";

const FloorScene = dynamic(() => import("./floor-scene"), { ssr: false });

type View = "still" | "loading" | "live";

export function FloorViewer({ text, children }: { text: FloorText; children: ReactNode }) {
  const surface = useRef<HTMLDivElement>(null);
  const [quality, setQuality] = useState<Quality | null>(null);
  const [view, setView] = useState<View>("still");
  const [entered, setEntered] = useState(false);
  const [exploded, setExploded] = useState(true);
  const [selected, setSelected] = useState<LayerId | null>(null);
  const [touched, setTouched] = useState(false);

  // Load shortly before the section is reached. Start the entrance once it is in view.
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const load = () => {
      const found = detectQuality();
      setQuality(found);
      if (found) setView("loading");
    };
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        near.disconnect();
        // At the top of the page the hero is still loading, so wait for the first scroll.
        if (window.scrollY > 8) load();
        else window.addEventListener("scroll", load, { once: true, passive: true });
      },
      { rootMargin: "700px 0px" },
    );
    const inside = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        inside.disconnect();
        setEntered(true);
      },
      { threshold: 0.45 },
    );
    near.observe(element);
    inside.observe(element);
    return () => {
      near.disconnect();
      inside.disconnect();
      window.removeEventListener("scroll", load);
    };
  }, []);

  const onReady = useCallback(() => setView("live"), []);
  const onLost = useCallback(() => {
    setView("still");
    setQuality(null);
  }, []);
  const live = view === "live";

  return (
    <div className="grid gap-x-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,23rem)] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] xl:gap-x-14">
      <div className="lg:col-start-2">{children}</div>
      <div className="relative -mx-gutter mt-4 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:ms-[calc(var(--spacing-gutter)*-1)] lg:me-0 lg:mt-0 lg:self-center">
        <div
          ref={surface}
          role={live ? "group" : undefined}
          aria-label={live ? text.viewer : undefined}
          tabIndex={live ? 0 : undefined}
          data-floor-3d={view}
          onPointerDown={() => setTouched(true)}
          className={clsx(
            "relative h-[min(64svh,30rem)] rounded-cut select-none lg:h-[min(76svh,50rem)]",
            "bg-[radial-gradient(closest-side,var(--color-navy-1),transparent)]",
            live && "touch-pan-y cursor-grab active:cursor-grabbing",
          )}
        >
          <Image
            src="/images/floor-layers.webp"
            alt={text.image}
            fill
            sizes="(min-width: 64rem) 46rem, 100vw"
            draggable={false}
            className={clsx("object-contain transition-opacity duration-700", live && "opacity-0")}
          />
          {quality && (
            <div className={clsx("absolute inset-0 transition-opacity duration-700", live ? "opacity-100" : "opacity-0")}>
              <Quiet onFail={onLost}>
                <FloorScene
                  quality={quality}
                  surface={surface}
                  selected={selected}
                  exploded={exploded}
                  entered={entered && live}
                  onSelect={setSelected}
                  onReady={onReady}
                  onLost={onLost}
                />
              </Quiet>
            </div>
          )}
        </div>

        <div
          className={clsx(
            "flex min-h-11 items-center justify-between gap-4 px-gutter transition-opacity duration-500",
            live ? "opacity-100" : "invisible opacity-0",
          )}
        >
          <p className={clsx("text-small text-muted transition-opacity duration-500", touched && "opacity-0")}>{text.hint}</p>
          <button
            type="button"
            onClick={() => setExploded((value) => !value)}
            className={buttonStyles({ variant: "secondary" })}
          >
            {exploded ? text.assemble : text.explode}
          </button>
        </div>
      </div>

      <div className="mt-6 min-w-0 lg:col-start-2 lg:mt-8">
        <ol
          aria-label={text.list}
          className="-mx-gutter flex snap-x gap-2 overflow-x-auto px-gutter pb-2 [scrollbar-width:none] lg:mx-0 lg:block lg:border-t lg:border-line lg:px-0 lg:pb-0"
        >
          {layerIds.map((id) => {
            const active = selected === id;
            return (
              <li key={id} className="shrink-0 snap-start scroll-ms-5 lg:border-b lg:border-line">
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={(event) => {
                    setSelected(active ? null : id);
                    event.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
                  }}
                  className={clsx(
                    "relative flex min-h-11 w-full items-center rounded-cut border px-4 text-start font-medium transition-colors duration-200",
                    "lg:rounded-none lg:border-0 lg:px-0 lg:text-[1.0625rem]",
                    "lg:before:me-0 lg:before:h-px lg:before:w-0 lg:before:bg-ice lg:before:transition-[width,margin] lg:before:duration-300 lg:before:ease-level",
                    active
                      ? "border-ice text-soft lg:before:me-4 lg:before:w-8"
                      : "border-line-strong text-muted hover:text-soft",
                  )}
                >
                  {text.layers[id].name}
                </button>
              </li>
            );
          })}
        </ol>

        {/* Every text shares one grid cell, so the height never changes. */}
        <div aria-live="polite" className="mt-5 grid lg:mt-6">
          <p className={clsx("text-muted transition-opacity duration-300 [grid-area:1/1]", selected && "invisible opacity-0")}>
            {text.prompt}
          </p>
          {layerIds.map((id) => (
            <p
              key={id}
              className={clsx(
                "text-soft transition-opacity duration-300 [grid-area:1/1]",
                selected !== id && "invisible opacity-0",
              )}
            >
              {text.layers[id].text}
            </p>
          ))}
        </div>
        <p className="mt-5 text-small text-muted">{text.scale}</p>
      </div>
    </div>
  );
}
