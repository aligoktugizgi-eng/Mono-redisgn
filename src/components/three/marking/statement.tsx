"use client";

import { type ReactNode, useRef } from "react";
import { gsap, motionOk, useGSAP } from "@/lib/gsap";
import { detectQuality } from "@/lib/three-support";
import type { FinishName } from "./finishes";

/**
 * A statement, painted on a concrete floor. Put its heading inside, marked with data-words, and give the section around it
 * the classes `relative isolate`. The heading stays on the page for reading, selecting and screen readers. Without 3D, and
 * with reduced motion, it is what shows.
 */
export function Statement({ finish = "worn", children }: { finish?: FinishName; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(`${motionOk} and (forced-colors: none)`, () => {
        const statement = root.current!;
        let stop: (() => void) | undefined;
        let current = true;
        const load = async () => {
          const quality = detectQuality();
          if (!quality) return;
          const { inspect } = await import("./inspect");
          if (!current) return;
          const live = () => (statement.dataset.live = "");
          const onLost = () => delete statement.dataset.live;
          stop = await inspect(statement, canvas.current!, quality, finish, live, onLost).catch(() => undefined);
          if (!current) stop?.();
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
        near.observe(statement);
        return () => {
          current = false;
          near.disconnect();
          window.removeEventListener("scroll", load);
          stop?.();
          delete statement.dataset.live;
        };
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="statement">
      <canvas ref={canvas} aria-hidden="true" />
      {children}
    </div>
  );
}
