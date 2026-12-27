"use client";

import clsx from "clsx";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { detectQuality, prefersReducedMotion, type Quality } from "@/lib/three-support";
import type { FilmProps } from "./film";
import { Quiet } from "./quiet";

interface FilmStageProps {
  children: (film: FilmProps) => ReactNode;
  /** Takes over where the scene cannot run live. */
  still?: ReactNode;
}

/**
 * Live 3D layer over the opening picture of a page. Nothing is downloaded until the page has
 * finished loading, and it is absolutely placed, so it cannot shift the layout.
 */
export function FilmStage({ children, still }: FilmStageProps) {
  /** Undefined until it has been decided. */
  const [quality, setQuality] = useState<Quality | null>();
  const [flip, setFlip] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let idle = 0;
    let turning = 0;
    const start = () => {
      const run = () => {
        setFlip(document.documentElement.dir === "rtl" && window.matchMedia("(orientation: landscape)").matches);
        // These scenes are all movement, so visitors who prefer less of it keep the picture.
        setQuality(prefersReducedMotion() ? null : detectQuality());
      };
      // Safari has no requestIdleCallback.
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(run, { timeout: 2000 });
      else idle = setTimeout(run, 300) as unknown as number;
    };
    // A page that is still arriving (page-turn.ts) comes to rest first.
    if (document.readyState === "complete") turning = window.setTimeout(start, document.documentElement.dataset.turn ? 1200 : 0);
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      clearTimeout(turning);
      if ("cancelIdleCallback" in window) window.cancelIdleCallback(idle);
      else clearTimeout(idle);
    };
  }, []);

  const onReady = useCallback(() => setReady(true), []);
  const onLost = useCallback(() => {
    setReady(false);
    setQuality(null);
  }, []);

  if (quality === null) return still;
  if (!quality) return null;
  return (
    <div
      aria-hidden="true"
      data-hero-3d={ready ? "ready" : "loading"}
      className={clsx(
        "absolute inset-0 transition-opacity duration-1000 rtl:landscape:-scale-x-100",
        ready ? "opacity-100" : "opacity-0",
      )}
    >
      <Quiet>{children({ quality, flip, onReady, onLost })}</Quiet>
    </div>
  );
}
