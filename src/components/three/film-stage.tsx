"use client";

import clsx from "clsx";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { detectQuality, prefersReducedMotion, type Quality } from "@/lib/three-support";
import type { FilmProps } from "./film";
import { Quiet } from "./quiet";

/** Sent to the window once the opening film of a page is live. What comes further down may get ready from then on. */
export const OPENED = "monoblok:opened";

interface FilmStageProps {
  children: (film: FilmProps) => ReactNode;
  /** The film in pictures. Takes over where it cannot run live, and until it does for whoever is already further down. */
  still?: ReactNode;
  /** The last picture of a film that plays by itself. Takes over where it cannot run live. */
  end?: ReactNode;
  /** Whether wide screens show it mirrored in Arabic, like the picture below it. */
  mirror?: boolean;
}

/**
 * Live 3D layer over the opening picture of a page. Nothing is downloaded until the page has
 * finished loading, and it is absolutely placed, so it cannot shift the layout.
 */
export function FilmStage({ children, still, end, mirror = true }: FilmStageProps) {
  /** Undefined until it has been decided. */
  const [quality, setQuality] = useState<Quality | null>();
  const [flip, setFlip] = useState(false);
  const [ready, setReady] = useState(false);
  /** The film covers everything below it. */
  const [covered, setCovered] = useState(false);
  /** The page has been scrolled, or was opened part of the way down, as after going back. */
  const [midway, setMidway] = useState(false);

  useEffect(() => {
    let idle = 0;
    let turning = 0;
    const start = () => {
      const run = () => {
        setFlip(mirror && document.documentElement.dir === "rtl" && window.matchMedia("(orientation: landscape)").matches);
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
  }, [mirror]);

  useEffect(() => {
    if (ready || midway) return;
    const look = () => setMidway(window.scrollY > window.innerHeight / 2);
    look();
    window.addEventListener("scroll", look, { passive: true });
    return () => window.removeEventListener("scroll", look);
  }, [ready, midway]);

  const onReady = useCallback(() => {
    setReady(true);
    window.dispatchEvent(new Event(OPENED));
  }, []);
  const onLost = useCallback(() => {
    setReady(false);
    setCovered(false);
    setQuality(null);
  }, []);

  return (
    <>
      {(quality === null || (midway && !covered)) && still}
      {quality === null && end}
      {quality && (
        <div
          aria-hidden="true"
          data-hero-3d={ready ? "ready" : "loading"}
          onTransitionEnd={() => setCovered(ready)}
          className={clsx(
            "absolute inset-0 transition-opacity duration-1000",
            mirror && "rtl:landscape:-scale-x-100",
            ready ? "opacity-100" : "opacity-0",
          )}
        >
          <Quiet>{children({ quality, flip, onReady, onLost })}</Quiet>
        </div>
      )}
    </>
  );
}
