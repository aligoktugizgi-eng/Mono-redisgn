"use client";

import clsx from "clsx";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Quiet } from "@/components/three/quiet";
import { buttonStyles } from "@/components/ui/button";
import { Slab } from "@/components/ui/card";
import { ArrowIcon, MinusIcon, PlusIcon, ResetIcon } from "@/components/ui/icons";
import { Name } from "@/components/ui/name";
import { Picture } from "@/components/ui/picture";
import { stars, systemIds, type FloorText, type SystemId } from "@/lib/floor-systems";
import { detectQuality, prefersReducedMotion, type Quality } from "@/lib/three-support";
import { OPENED } from "../film-stage";
import { useConnector } from "./connector";
import { fetchOpening } from "./fetch-opening";
import { Sample } from "./sample";

const FloorScene = dynamic(() => import("./floor-scene"), { ssr: false });

type View = "still" | "loading" | "live";

/** The lines of the slider lie close together at the bottom and spread over its height. `--n` is 1 for the top one. */
const spread = "0 calc(var(--n) * -1 * (12px + var(--open, 1) * (100cqh - 2.75rem)))";

interface FloorViewerProps {
  text: FloorText;
  /** Name and page of each system, from the site's own menu. */
  systems: Record<SystemId, { name: string; href: string }>;
}

export function FloorViewer({ text, systems }: FloorViewerProps) {
  const surface = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLDivElement>(null);
  const [quality, setQuality] = useState<Quality | null>(null);
  const [calm, setCalm] = useState(false);
  const [view, setView] = useState<View>("still");
  const [entered, setEntered] = useState(false);
  const [touched, setTouched] = useState(false);
  /** Where the camera has gone from its first view: up close to the picked layer, or to where a hand has turned it. */
  const [away, setAway] = useState<"close" | "turned" | null>(null);
  const [resets, setResets] = useState(0);
  /** How often a button has asked to come closer, minus how often to see more, and whether one of the two is used up. */
  const [zooms, setZooms] = useState(0);
  const [limit, setLimit] = useState(0);
  /** Rows under the mouse, on the model and in the list. Two values, because leaving one overlaps with entering the other. */
  const [onModel, setOnModel] = useState(-1);
  const [onList, setOnList] = useState(-1);
  const hovered = onList >= 0 ? onList : onModel;
  const [exploded, setExploded] = useState(true);
  const [{ system, row, picks }, setShown] = useState({ system: "coating" as SystemId, row: stars.coating, picks: 0 });
  const { frame, line, onOutline } = useConnector(row, calm);

  // Load shortly before the section is reached, or on a fast device while the visitor still looks at the opening film.
  // Start the entrance once it is in view.
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    let quiet = 0;
    let started = false;
    const load = () => {
      if (started) return;
      started = true;
      const found = detectQuality();
      setCalm(prefersReducedMotion());
      setQuality(found);
      if (found) setView("loading");
    };
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
        near.disconnect();
        // At the top of the page the opening film is still loading, so wait for it or for the first scroll.
        if (window.scrollY > 8) load();
        else window.addEventListener("scroll", load, { once: true, passive: true });
      },
      { rootMargin: "700px 0px" },
    );
    const inside = new IntersectionObserver(
      (entries) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
        inside.disconnect();
        setEntered(true);
      },
      { threshold: 0.45 },
    );
    near.observe(element);
    inside.observe(element);
    const early = () => {
      if (detectQuality() === "high") quiet = window.setTimeout(load, 1500);
    };
    window.addEventListener(OPENED, early, { once: true });
    return () => {
      window.removeEventListener(OPENED, early);
      clearTimeout(quiet);
      near.disconnect();
      inside.disconnect();
      window.removeEventListener("scroll", load);
    };
  }, []);

  const onReady = useCallback(() => setView("live"), []);
  // The still picture fades in over the last frame, and only then does the scene go.
  const onLost = useCallback(() => {
    setView("still");
    setTimeout(() => setQuality(null), 1000);
  }, []);
  const onGrab = useCallback(() => {
    setTouched(true);
    setAway("turned");
  }, []);
  // A layer in the hand is the one the text is about. The camera stays where it is.
  const onLift = useCallback((next: number) => {
    setTouched(true);
    setAway("turned");
    setShown((now) => ({ ...now, row: next }));
  }, []);
  // The slider takes the camera out of a close-up, but leaves it where a hand has turned it.
  const onPull = useCallback((apart: boolean) => {
    setTouched(true);
    setExploded(apart);
    setAway((now) => (now === "close" ? null : now));
  }, []);
  const zoom = (way: 1 | -1) => {
    if (limit === -way) return;
    setZooms((count) => count + way);
    onGrab();
  };
  // The same layer picked again leads back out, see Director.show().
  const pick = useCallback(
    (next: number) => {
      setShown((now) => ({ ...now, row: next, picks: now.picks + 1 }));
      setAway((now) => (next === row && now === "close" ? null : "close"));
    },
    [row],
  );
  const reset = () => {
    setResets((count) => count + 1);
    setAway(null);
    // The button goes away, so the keyboard returns to the model.
    surface.current?.focus({ preventScroll: true });
  };
  const live = view === "live";
  const { layers } = text.systems[system];

  return (
    <div ref={frame} data-reveal-block className="relative -mx-gutter lg:mx-0">
      <Slab role="group" aria-label={text.systemsLabel} data-reveal="slab" className="mb-[3px] grid-cols-2 max-lg:rounded-none lg:grid-cols-4 lg:rounded-b-none">
        {systemIds.map((id) => {
          const active = id === system;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setShown((now) => ({ ...now, system: id, row: stars[id] }));
                setAway(null);
              }}
              className={clsx(
                "relative px-gutter py-4 text-start transition-colors duration-300 focus-visible:outline-offset-[-4px] active:bg-navy-3 active:opacity-100 active:duration-75 lg:px-8 lg:py-6 laptop:py-3.5",
                active ? "bg-navy-1" : "bg-jet-soft hover:bg-jet-raised",
              )}
            >
              <span
                aria-hidden="true"
                className={clsx(
                  "absolute inset-x-0 top-0 h-px origin-left bg-soft transition-[scale] duration-700 ease-level rtl:origin-right",
                  active ? "scale-x-100" : "scale-x-0",
                )}
              />
              <span className={clsx("block leading-snug font-medium transition-colors duration-300", active ? "text-soft" : "text-soft/75")}>
                <Name>{systems[id].name}</Name>
              </span>
              <span className="mt-1 block text-small text-muted">{text.systems[id].tag}</span>
            </button>
          );
        })}
      </Slab>

      <Slab className="max-lg:rounded-none lg:grid-cols-5 lg:rounded-t-none">
        <div
          data-floor-panel
          // On a laptop the whole viewer fits below the header.
          className="relative h-[min(56svh,28rem)] overflow-hidden bg-jet-soft md:h-[min(58svh,38rem)] lg:col-span-3 lg:h-auto lg:min-h-[clamp(33rem,66svh,44rem)] laptop:min-h-[calc(100svh-11rem)]"
        >
          <div
            ref={surface}
            role={live ? "group" : undefined}
            aria-label={live ? text.viewer : undefined}
            tabIndex={live ? 0 : undefined}
            data-floor-3d={view}
            className={clsx(
              // The still is measured against this box. The panel itself has no fixed height, which Chrome reports as 0.
              "@container-[size] absolute inset-0 select-none focus-visible:outline-offset-[-4px]",
              live && "cursor-grab touch-pan-y [-webkit-touch-callout:none] active:cursor-grabbing",
            )}
          >
            <Stills system={system} alt={text.systems[system].image} hidden={live} />
            {quality && (
              <div className={clsx("absolute inset-0 transition-opacity duration-1000", live ? "opacity-100" : "opacity-0")}>
                <Quiet onFail={onLost}>
                  <FloorScene
                    quality={quality}
                    surface={surface}
                    slider={slider}
                    system={system}
                    row={row}
                    picks={picks}
                    hovered={hovered}
                    resets={resets}
                    zooms={zooms}
                    exploded={exploded}
                    entered={live && entered}
                    calm={calm}
                    onSelect={pick}
                    onHover={setOnModel}
                    onGrab={onGrab}
                    onLift={onLift}
                    onPull={onPull}
                    onLimit={setLimit}
                    onOutline={onOutline}
                    onReady={onReady}
                    onLost={onLost}
                  />
                </Quiet>
              </div>
            )}
          </div>

          {/* A drawing of the four layers. A hand pulls its top line up or down, and the real ones follow. */}
          <div
            ref={slider}
            role="slider"
            tabIndex={live ? 0 : -1}
            aria-label={text.gap}
            aria-orientation="vertical"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={100}
            className={clsx(
              "group/gap @container-[size] absolute bottom-[4.25rem] left-gutter z-1 h-32 w-12 cursor-ns-resize touch-none transition-opacity duration-700 select-none [-webkit-touch-callout:none] lg:bottom-24 lg:left-8 lg:h-44 laptop:bottom-20",
              live ? "opacity-100" : "invisible opacity-0",
            )}
          >
            <span className="absolute top-4 bottom-7 left-0 w-px bg-line-strong" />
            {layers.map((_, index) => (
              <span
                key={index}
                style={{ "--n": (3 - index) / 3, translate: spread } as CSSProperties}
                className={clsx(
                  "absolute bottom-4 left-0 origin-left transition-[scale,background-color] duration-300 group-hover/gap:scale-x-125 group-active/gap:scale-x-125",
                  index ? "h-px w-5" : "h-[3px] w-8 rounded-cut",
                  index === 0 ? "bg-soft" : index === row ? "bg-soft/80" : "bg-control",
                )}
              />
            ))}
          </div>

          {/* The button stays on the left in every language: the broken corner is on the right. */}
          <div
            data-floor-controls
            className={clsx(
              "pointer-events-none absolute inset-x-0 bottom-0 flex flex-row-reverse items-center justify-between gap-4 bg-linear-to-t from-jet-soft/80 to-transparent px-gutter pt-12 pb-4 transition-opacity duration-700 lg:px-8 lg:pb-7 laptop:pb-5 rtl:flex-row",
              live ? "opacity-100" : "invisible opacity-0",
            )}
          >
            <div className="flex items-center gap-1 sm:gap-6">
              <div className="grid items-center justify-items-end text-small *:transition-[opacity,visibility] *:duration-500 sm:*:[grid-area:1/1]">
                {/* On a phone there is only room for it above the model. */}
                <p
                  className={clsx(
                    "text-muted max-sm:absolute max-sm:inset-x-gutter max-sm:bottom-[calc(min(56svh,28rem)-2.75rem)] max-sm:text-center",
                    (touched || away) && "opacity-0",
                  )}
                >
                  {text.hint}
                </p>
                <button
                  type="button"
                  onClick={reset}
                  className={clsx(
                    "group/reset pointer-events-auto inline-flex min-h-11 items-center gap-2.5 text-soft max-sm:w-11 max-sm:justify-center",
                    !away && "pointer-events-none invisible opacity-0",
                  )}
                >
                  <ResetIcon className="shrink-0 text-muted transition-[rotate,color] duration-500 ease-level group-hover/reset:-rotate-90 group-hover/reset:text-soft" />
                  <span className="max-sm:sr-only">{text.reset}</span>
                </button>
              </div>
              <div className="flex gap-[3px]">
                {([-1, 1] as const).map((way) => (
                  <button
                    key={way}
                    type="button"
                    aria-label={way > 0 ? text.zoomIn : text.zoomOut}
                    aria-disabled={limit === -way}
                    onClick={() => zoom(way)}
                    className={clsx(
                      "press pointer-events-auto grid size-11 place-items-center rounded-cut border border-control bg-jet-soft/70 text-soft",
                      limit === -way ? "opacity-45" : "hover:border-soft hover:bg-navy-2 active:bg-navy-3",
                    )}
                  >
                    {way > 0 ? <PlusIcon /> : <MinusIcon />}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setExploded((value) => !value);
                setAway(null);
              }}
              className={clsx(buttonStyles({ variant: "secondary" }), "pointer-events-auto bg-jet-soft/70 max-sm:px-3.5 sm:shrink-0")}
            >
              {exploded ? text.assemble : text.explode}
            </button>
          </div>
        </div>

        <div className="slab lg:col-span-2 lg:grid-rows-[auto_1fr]">
          <ol aria-label={text.list} className="slab grid-cols-4 lg:grid-cols-1">
            {layers.map((layer, index) => {
              const active = index === row;
              return (
                <li key={index} data-reveal className="grid">
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => pick(index)}
                    onPointerEnter={(event) => event.pointerType !== "touch" && setOnList(index)}
                    onPointerLeave={() => setOnList(-1)}
                    className={clsx(
                      "relative flex flex-col items-center gap-2.5 px-1 py-4 text-center transition-colors duration-300 focus-visible:outline-offset-[-4px] active:bg-navy-3 active:opacity-100 active:duration-75",
                      "lg:flex-row-reverse lg:justify-between lg:gap-6 lg:px-8 lg:py-5 lg:text-start laptop:py-2.5",
                      active ? "bg-navy-1" : index === hovered ? "bg-jet-raised" : "bg-jet-soft",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={clsx(
                        "absolute inset-x-0 bottom-0 h-px origin-left bg-soft/70 transition-[scale] duration-700 ease-level rtl:origin-right",
                        active ? "scale-x-100" : "scale-x-0",
                      )}
                    />
                    <Sample system={system} row={index} className="size-9 lg:size-11 laptop:size-10" />
                    <span className={clsx("text-small font-medium lg:hidden", active ? "text-soft" : "text-muted")}>{layer.short}</span>
                    {/* A new system brings new rows. The key restarts their entrance. */}
                    <span key={system} className="hidden animate-rise lg:block" style={{ animationDelay: `${index * 60}ms` }}>
                      <span className="block text-[1.0625rem] font-medium text-soft">{layer.name}</span>
                      <span className="mt-0.5 block text-small text-muted">{layer.role}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div data-reveal className="flex flex-col justify-between gap-7 bg-jet-soft px-gutter py-7 lg:px-8 lg:py-8 laptop:gap-4 laptop:py-5">
            {/* Every text shares one grid cell, so the height never changes. */}
            <div aria-live="polite" className="grid">
              {systemIds.flatMap((id) =>
                text.systems[id].layers.map((layer, index) => {
                  const shown = id === system && index === row;
                  return (
                    <div
                      key={`${id}-${index}`}
                      className={clsx(
                        "[grid-area:1/1] *:transition-[opacity,translate] *:duration-500 *:ease-level",
                        shown
                          ? "*:nth-2:delay-75 *:nth-3:delay-150"
                          : "invisible *:translate-y-3 *:opacity-0 *:duration-0",
                      )}
                    >
                      <h3 className="text-h3">{layer.name}</h3>
                      <p className="mt-1 text-small text-muted lg:hidden">{layer.role}</p>
                      <p className="mt-3 text-muted laptop:mt-2">{layer.text}</p>
                    </div>
                  );
                }),
              )}
            </div>
            <div>
              <Link
                href={systems[system].href}
                // The viewer grows into the picture on that page (page-turn.ts), so it had better be there.
                data-turn="grow"
                onPointerEnter={() => fetchOpening(system)}
                onFocus={() => fetchOpening(system)}
                className="group/link inline-flex min-h-11 items-center gap-3 font-medium text-soft"
              >
                <span className="link-line">
                  {text.open}
                  <span className="sr-only">: {systems[system].name}</span>
                </span>
                <ArrowIcon className="shrink-0 text-muted transition-[translate,color] duration-300 group-hover/link:translate-x-1 group-hover/link:text-soft rtl:group-hover/link:-translate-x-1" />
              </Link>
              <p className="mt-3 text-small text-muted laptop:mt-0.5">{text.scale}</p>
            </div>
          </div>
        </div>
      </Slab>

      <svg
        aria-hidden="true"
        className={clsx(
          "pointer-events-none absolute inset-0 hidden size-full text-soft/70 transition-opacity duration-1000 lg:block",
          live && entered ? "opacity-100" : "opacity-0",
        )}
      >
        <g ref={line} fill="none" stroke="currentColor" className="opacity-0 transition-opacity duration-500">
          <path />
          <circle r="2.5" fill="currentColor" stroke="none" />
        </g>
      </svg>
    </div>
  );
}

/** Pictures of the same model, for the moments before the 3D is ready and for devices without it. */
function Stills({ system, alt, hidden }: { system: SystemId; alt: string; hidden: boolean }) {
  const [loaded, setLoaded] = useState<readonly SystemId[]>([]);
  const [shown, setShown] = useState<SystemId>("coating");
  // The last picture stays until the next one has arrived.
  useEffect(() => {
    if (loaded.includes(system)) setShown(system);
  }, [loaded, system]);
  const wanted = systemIds.filter((id) => id === "coating" || id === shown || (id === system && !hidden));

  return wanted.map((id) => (
    <Picture
      key={id}
      src={`/images/floor-${id}.webp`}
      alt={id === shown ? alt : ""}
      width={2040}
      height={1700}
      sizes="(min-width: 64rem) 62rem, 150vw"
      draggable={false}
      onLoad={() => setLoaded((now) => (now.includes(id) ? now : [...now, id]))}
      className={clsx(
        // The middle square, four fifths of its height, always fits the panel, exactly like the 3D view.
        "pointer-events-none absolute top-1/2 left-1/2 h-[125cqmin] w-auto max-w-none -translate-1/2 transition-opacity duration-700",
        // On a panel wider than the picture its sides fade out.
        "mask-[linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]",
        (hidden || id !== shown) && "opacity-0",
      )}
    />
  ));
}
