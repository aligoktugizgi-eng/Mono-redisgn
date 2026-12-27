"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { Photo } from "./photo";

interface DeckProps {
  /** Files in /photos, see Photo. */
  photos: string[];
  /** The one to show. */
  active: number;
  sizes: string;
  className?: string;
}

/**
 * Pictures in one frame. The one picked is laid over the last, from the bottom up, like the next slab. See ".deck"
 * in globals.css. The others load once the frame comes near the window, so that none is late when it is picked.
 */
export function Deck({ photos, active, sizes, className }: DeckProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [shown, setShown] = useState({ now: active, before: active });
  if (shown.now !== active) setShown({ now: active, before: shown.now });

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => entries.some(({ isIntersecting }) => isIntersecting) && setNear(true), { rootMargin: "400px" });
    if (frame.current) observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={frame} aria-hidden="true" className={clsx("deck relative overflow-hidden bg-jet-raised", className)}>
      {photos.map((name, i) => (
        <div key={i} data-now={i === shown.now || undefined} data-before={i === shown.before || undefined}>
          {(near || i === active) && <Photo name={name} sizes={sizes} eager={near} />}
        </div>
      ))}
    </div>
  );
}
