"use client";

import clsx from "clsx";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { Quiet } from "@/components/three/quiet";
import { detectQuality, prefersReducedMotion, type Quality } from "@/lib/three-support";

const HeroScene = dynamic(() => import("./hero-scene"), { ssr: false });

/**
 * Live 3D layer over the hero picture. Nothing is downloaded until the page has
 * finished loading, and it is absolutely placed, so it cannot shift the layout.
 */
export function HeroStage() {
  const [quality, setQuality] = useState<Quality | null>(null);
  const [flip, setFlip] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let idle = 0;
    let turning = 0;
    const start = () => {
      const run = () => {
        setFlip(document.documentElement.dir === "rtl" && window.matchMedia("(orientation: landscape)").matches);
        // The aisle is all movement, so visitors who prefer less of it keep the picture.
        setQuality(prefersReducedMotion() ? null : detectQuality());
      };
      // Safari has no requestIdleCallback.
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(run, { timeout: 2000 });
      else idle = setTimeout(run, 300) as unknown as number;
    };
    // A page that is still being laid (page-turn.ts) comes to rest first.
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
      <Quiet>
        <HeroScene quality={quality} flip={flip} onReady={onReady} onLost={onLost} />
      </Quiet>
    </div>
  );
}
