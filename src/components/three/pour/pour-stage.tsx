"use client";

import { type ReactNode, useRef } from "react";
import { gsap, motionOk, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { detectQuality } from "@/lib/three-support";

interface PourStageProps {
  labelledBy: string;
  /** What shows without WebGL and with reduced motion: the floor, half coated. */
  still: ReactNode;
  /** The words over it. */
  children: ReactNode;
}

/**
 * A window onto a floor that is being coated. It holds still while the page scrolls on behind it, and the scrolling brings
 * the coat closer. Where the scene cannot run, the section is as high as the window and shows its still picture.
 */
export function PourStage({ labelledBy, still, children }: PourStageProps) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const start = (shape: "wide" | "tall") => () => {
        const section = root.current!;
        const view = section.querySelector<HTMLElement>("[data-pour-view]")!;
        let stop: (() => void) | undefined;
        let current = true;
        /** Back to the still picture. The room for the scrolling goes too, unless the visitor is there already: the page would jump. */
        const rest = () => {
          delete section.dataset.live;
          section.dataset.rests = section.getBoundingClientRect().top > window.innerHeight ? "low" : "high";
          section.style.removeProperty("--poured");
          // Everything below has moved up. Without this it would come into view a whole window too late.
          ScrollTrigger.refresh();
        };
        const load = async () => {
          const quality = detectQuality();
          if (!quality) return rest();
          const { pour } = await import("./pour");
          if (!current) return;
          // A canvas that has given its context back never gets another, so every start has its own.
          const own = document.createElement("canvas");
          view.append(own);
          const live = () => (section.dataset.live = "");
          const end = await pour(section, view, own, shape, quality, live, rest).catch(() => undefined);
          stop = () => {
            end?.();
            own.remove();
          };
          if (!end) rest();
          if (!current || !end) stop();
        };
        const near = new IntersectionObserver(
          (entries) => {
            if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
            near.disconnect();
            if (window.scrollY > 8) void load();
            else window.addEventListener("scroll", load, { once: true, passive: true });
          },
          { rootMargin: "160% 0px" },
        );
        near.observe(section);
        return () => {
          current = false;
          near.disconnect();
          window.removeEventListener("scroll", load);
          stop?.();
          delete section.dataset.live;
          delete section.dataset.rests;
          section.style.removeProperty("--poured");
        };
      };
      const media = gsap.matchMedia();
      media.add(`${motionOk} and (forced-colors: none) and (orientation: landscape)`, start("wide"));
      media.add(`${motionOk} and (forced-colors: none) and (orientation: portrait)`, start("tall"));
    },
    { scope: root },
  );

  return (
    <section ref={root} aria-labelledby={labelledBy} className="pour">
      <div className="sticky top-0 isolate h-svh overflow-hidden">
        <div data-pour-view aria-hidden="true" className="absolute inset-0 -z-10">
          {still}
        </div>
        {children}
      </div>
    </section>
  );
}
