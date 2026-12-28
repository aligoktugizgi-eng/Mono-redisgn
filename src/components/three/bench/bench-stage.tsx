"use client";

import clsx from "clsx";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { Reveal } from "@/components/motion/marks";
import { Button } from "@/components/ui/button";
import { Name } from "@/components/ui/name";
import { Container } from "@/components/ui/section";
import type { HomeText } from "@/content/home";
import { systemIds, type SystemId } from "@/lib/floor-systems";
import { Sources } from "@/components/ui/picture";
import { benchPicture } from "@/lib/opening-picture";
import type { FilmProps } from "../film";
import { FilmStage } from "../film-stage";
import { Sample } from "../floor/sample";
import type { BenchHandle } from "./bench-scene";

const BenchScene = dynamic(() => import("./bench-scene"), { ssr: false });

/** The floor in the still picture, and the first one live. */
const FIRST: SystemId = "polishing";
/** How much of the stage has to be in view before the ring drops onto it. */
const SHARE = 0.45;

const still = benchPicture();

interface BenchStageProps {
  text: HomeText["bench"];
  /** Names of the floor systems, from the site's own menu. */
  systems: Record<SystemId, string>;
}

/** A polished floor with things on it to pick up, stretch and drop. Everything can also be done with the buttons. */
export function BenchStage({ text, systems }: BenchStageProps) {
  const section = useRef<HTMLElement>(null);
  const handle = useRef<BenchHandle>(null);
  /** Less than a screen away. Nothing is loaded before. */
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [entered, setEntered] = useState<"now" | "late">();
  const [touched, setTouched] = useState(false);
  const [system, setSystem] = useState<SystemId>(FIRST);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
      setNear(true);
      observer.disconnect();
    }, { rootMargin: "100%" });
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (entered) return;
    const observer = new IntersectionObserver((entries) => entries.some(({ isIntersecting }) => isIntersecting) && setEntered(ready ? "now" : "late"), { threshold: SHARE });
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, [ready, entered]);

  const onTouch = useCallback(() => setTouched(true), []);
  const scene = (film: FilmProps) => (
    <BenchScene
      {...film}
      onReady={() => {
        film.onReady();
        setReady(true);
      }}
      onLost={() => {
        film.onLost();
        setReady(false);
      }}
      {...{ system: FIRST, entered, handle, onTouch }}
    />
  );

  return (
    <section
      ref={section}
      aria-labelledby="bench"
      className="relative isolate flex h-[min(100svh,48rem)] min-h-[36rem] flex-col justify-between overflow-hidden bg-jet lg:h-[min(100svh,62rem)]"
    >
      <picture className="absolute inset-0 -z-10">
        <Sources picture={still} media="(orientation: landscape)" />
        {/* eslint-disable-next-line @next/next/no-img-element -- next/image cannot switch pictures by screen */}
        <img {...still.tall} alt="" loading="lazy" className="size-full object-cover" />
      </picture>
      {near && (
        <div className="absolute inset-0 -z-10">
          <FilmStage mirror={false}>{scene}</FilmStage>
        </div>
      )}
      {/* The floor comes out of the dark and goes back into it, wherever the picture is cut. */}
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(var(--color-jet),transparent_7rem,transparent_calc(100%-10rem),var(--color-jet))]" />
      <div
        hidden
        data-film-surface
        role="group"
        aria-label={text.surface}
        tabIndex={0}
        className="absolute inset-0 cursor-default touch-pan-y select-none focus-visible:outline-offset-[-6px]"
      />

      <Container className="pointer-events-none relative pt-26 lg:pt-32">
        {/* The floor behind the text can be lit terrazzo, so a shade lies between them. */}
        <Reveal className="relative w-fit max-w-xl before:absolute before:-inset-x-28 before:-inset-y-16 before:-z-10 before:bg-[radial-gradient(closest-side,rgb(5_5_5/0.78),rgb(5_5_5/0.5)_55%,transparent)]">
          <h2 id="bench" data-reveal="lines" className="text-h2">
            {text.title}
          </h2>
          <p data-reveal className="mt-3 text-soft/80 lg:mt-4">
            {text.text}
          </p>
        </Reveal>
      </Container>

      <div
        className={clsx(
          "pointer-events-none relative bg-linear-to-t from-jet to-transparent pt-12 pb-6 transition-opacity duration-700 lg:pb-9",
          ready ? "opacity-100" : "invisible opacity-0",
        )}
      >
        <Container className="grid gap-x-10 gap-y-5 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className={clsx("mb-3 text-small text-soft/80 transition-opacity duration-500", touched && "opacity-0")}>{text.hint}</p>
            <Button variant="secondary" className="pointer-events-auto bg-jet/70 backdrop-blur-sm" onClick={() => handle.current?.lift("ring")}>
              {text.lift}
            </Button>
          </div>
          <div role="group" aria-label={text.floors} className="flex items-center gap-4 md:flex-col md:items-end md:gap-3">
            <p aria-live="polite" className="order-last text-small text-soft/80 md:order-none">
              <Name>{systems[system]}</Name>
            </p>
            <div className="pointer-events-auto flex gap-2">
              {systemIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={id === system}
                  aria-label={systems[id]}
                  onClick={() => {
                    if (id === system) return;
                    setSystem(id);
                    handle.current?.finish(id);
                  }}
                  className={clsx(
                    "press rounded-cut border p-[3px]",
                    id === system ? "border-soft" : "border-control/60 hover:border-soft/70",
                  )}
                >
                  <Sample system={id} row={id === "concrete" ? 0 : 1} className="size-9 border-0" />
                </button>
              ))}
            </div>
          </div>
          <p className="text-small text-muted md:col-span-2">{text.note}</p>
        </Container>
      </div>
    </section>
  );
}
