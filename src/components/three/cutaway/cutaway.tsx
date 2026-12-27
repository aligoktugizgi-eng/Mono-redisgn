"use client";

import { type ReactNode, useRef } from "react";
import { gsap, motionOk, useGSAP } from "@/lib/gsap";
import { detectQuality } from "@/lib/three-support";

/**
 * A building, cut open. Scrolling takes the window down through it like a lift: past halls as wide as the window, and
 * past the sawn edges of the floors between them.
 *
 * Mark the storeys with data-storey and the name of their photograph, the photographs with data-still and the edges of
 * the slabs with data-slab. Those are what shows without scripts or 3D, and with reduced motion.
 */
export function Cutaway({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(motionOk, () => {
        const building = root.current!;
        let stop: (() => void) | undefined;
        let current = true;
        const load = async () => {
          const quality = detectQuality();
          if (!quality) return;
          const { ride } = await import("./ride");
          if (!current) return;
          const live = () => (building.dataset.live = "");
          const onLost = () => delete building.dataset.live;
          stop = await ride(building, canvas.current!, quality, live, onLost);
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
        near.observe(building);
        return () => {
          current = false;
          near.disconnect();
          window.removeEventListener("scroll", load);
          stop?.();
          delete building.dataset.live;
        };
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="cutaway">
      <div aria-hidden="true">
        <canvas ref={canvas} />
      </div>
      {children}
    </div>
  );
}
