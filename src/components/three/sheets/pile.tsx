"use client";

import { type CSSProperties, type ReactNode, useRef } from "react";
import { gsap, motionOk, useGSAP } from "@/lib/gsap";
import { detectQuality } from "@/lib/three-support";

/**
 * Photographs as wide as the window, laid over one another while the page is scrolled. Each is a sheet of rubber:
 * the next one is pulled up from below until it gives way and snaps over the last, see lay.ts.
 *
 * Where that cannot run, each slab goes back into the dark as the next is laid over it, and with reduced motion they
 * are simply listed. Mark the slabs with data-slab, their pictures with data-picture and their words with data-printed.
 */
export function Pile({ slabs, children }: { slabs: number; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(motionOk, () => {
        const pile = root.current!;
        let plain = stack(pile);
        let stop: (() => void) | undefined;
        let current = true;
        const load = async () => {
          const quality = detectQuality();
          if (!quality) return;
          const { lay } = await import("./lay");
          if (!current) return;
          const live = () => {
            plain.revert();
            pile.dataset.live = "";
          };
          const onLost = () => {
            delete pile.dataset.live;
            plain = stack(pile);
          };
          stop = await lay(pile, canvas.current!, quality, live, onLost);
          if (!current) stop();
        };
        const near = new IntersectionObserver(
          (entries) => {
            if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
            near.disconnect();
            // At the top of the page the hero is still loading, so wait for the first scroll.
            if (window.scrollY > 8) void load();
            else window.addEventListener("scroll", load, { once: true, passive: true });
          },
          { rootMargin: "250% 0px" },
        );
        near.observe(pile);
        return () => {
          current = false;
          near.disconnect();
          window.removeEventListener("scroll", load);
          stop?.();
          plain.revert();
          delete pile.dataset.live;
        };
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="pile" style={{ "--slabs": slabs } as CSSProperties}>
      <canvas ref={canvas} aria-hidden="true" />
      {children}
    </div>
  );
}

const stack = (pile: HTMLElement) =>
  gsap.context(() => {
    const slabs = gsap.utils.toArray<HTMLElement>("[data-slab]", pile);
    slabs.slice(0, -1).forEach((slab, i) =>
      gsap.to(slab.firstElementChild, {
        scale: 0.93,
        opacity: 0.28,
        ease: "none",
        scrollTrigger: { trigger: slabs[i + 1], start: "top bottom", end: "top top", scrub: true },
      }),
    );
  });
