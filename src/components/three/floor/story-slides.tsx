"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { Framed } from "@/components/ui/framed";
import { scenePicture } from "@/lib/opening-picture";
import { follow } from "../follow";
import type { StoryName } from "./story-scene";

/**
 * The film as still pictures, one for each scene: for devices without 3D, for visitors who prefer less motion, and
 * for whoever scrolls before the film has loaded. A picture is fetched when its scene is the next one or closer.
 */
export function StorySlides({ name }: { name: StoryName }) {
  const holder = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);
  /** The scene on show. 0 is the opening picture of the page, which lies below these. */
  const [at, setAt] = useState(0);
  const [fetched, setFetched] = useState<readonly number[]>([]);

  useEffect(() => {
    const picture = holder.current;
    if (!picture) return;
    const section = picture.closest("section");
    setCount(section?.querySelectorAll("[data-scene]").length ?? 0);
    return follow(picture, (scene) => {
      const now = Math.round(scene);
      setAt(now);
      setFetched((all) => (all.includes(now) && all.includes(now + 1) ? all : [...new Set([...all, now - 1, now, now + 1])]));
      section?.style.setProperty("--scene", String(now));
    });
  }, []);

  return (
    <div ref={holder} className="absolute inset-0">
      {Array.from({ length: count }, (_, i) => {
        if (!fetched.includes(i + 1)) return null;
        return <Framed key={i} picture={scenePicture(name, i + 1)} className={clsx("transition-opacity duration-700", i + 1 > at && "opacity-0")} />;
      })}
    </div>
  );
}
