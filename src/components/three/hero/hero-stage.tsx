"use client";

import clsx from "clsx";
import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useState, type ReactNode } from "react";
import { detectQuality, type Quality } from "@/lib/three-support";

const HeroScene = dynamic(() => import("./hero-scene"), { ssr: false });

/** Any 3D failure leaves the still picture in place. */
class Quiet extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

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
    const start = () => {
      const run = () => {
        setFlip(document.documentElement.dir === "rtl" && window.matchMedia("(orientation: landscape)").matches);
        setQuality(detectQuality());
      };
      // Safari has no requestIdleCallback.
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(run, { timeout: 2000 });
      else idle = setTimeout(run, 300) as unknown as number;
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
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
