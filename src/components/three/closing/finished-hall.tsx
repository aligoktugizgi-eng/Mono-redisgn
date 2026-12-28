"use client";

import { type ReactNode, useRef } from "react";
import { gsap, motionOk, useGSAP } from "@/lib/gsap";
import { detectQuality } from "@/lib/three-support";

/**
 * A finished hall at night, behind the call to action at the end of every page. Its lamps go on bay by bay as it scrolls into
 * view. Put its still picture inside, with all lamps on. That is what shows without WebGL and with reduced motion.
 */
export function FinishedHall({ className, children }: { className?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const start = (shape: "wide" | "tall") => () => {
        const hall = root.current!;
        let stop: (() => void) | undefined;
        let current = true;
        const load = async () => {
          const quality = detectQuality();
          if (!quality) return;
          const { switchLamps } = await import("./lamps");
          if (!current) return;
          // A canvas that has given its context back never gets another, so every start has its own.
          const own = document.createElement("canvas");
          hall.append(own);
          const live = () => (hall.dataset.live = "");
          const onLost = () => delete hall.dataset.live;
          const end = await switchLamps(hall, own, shape, quality, live, onLost).catch(() => undefined);
          stop = () => {
            end?.();
            own.remove();
          };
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
        near.observe(hall);
        return () => {
          current = false;
          near.disconnect();
          window.removeEventListener("scroll", load);
          stop?.();
          delete hall.dataset.live;
        };
      };
      const media = gsap.matchMedia();
      media.add(`${motionOk} and (forced-colors: none) and (min-width: 48rem)`, start("wide"));
      media.add(`${motionOk} and (forced-colors: none) and (max-width: 47.99rem)`, start("tall"));
    },
    { scope: root },
  );

  return (
    <div ref={root} aria-hidden="true" className={`finished-hall ${className ?? ""}`}>
      {children}
    </div>
  );
}
