"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import type { SystemId } from "@/lib/floor-systems";
import { scenePicture } from "@/lib/opening-picture";
import { follow } from "../follow";

/** The film as still pictures, one for each scene, for devices without 3D and visitors who prefer less motion. */
export function StorySlides({ system }: { system: SystemId }) {
  const holder = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);
  /** The scene on show. 0 is the opening picture of the page, which lies below these. */
  const [at, setAt] = useState(0);

  useEffect(() => {
    const picture = holder.current;
    if (!picture) return;
    const section = picture.closest("section");
    setCount(section?.querySelectorAll("[data-scene]").length ?? 0);
    return follow(picture, (scene) => {
      setAt(Math.round(scene));
      section?.style.setProperty("--scene", String(Math.round(scene)));
    });
  }, []);

  return (
    <div ref={holder} className="absolute inset-0">
      {Array.from({ length: count }, (_, i) => {
        const { wide, tall } = scenePicture(system, i + 1);
        return (
          <picture key={i}>
            <source media="(orientation: landscape)" srcSet={wide.srcSet ?? wide.src} sizes="100vw" />
            <img
              {...tall}
              alt=""
              className={clsx(
                "absolute inset-0 size-full object-cover object-[50%_40%] transition-opacity duration-700 landscape:object-[50%_45%] rtl:landscape:-scale-x-100",
                i + 1 > at && "opacity-0",
              )}
            />
          </picture>
        );
      })}
    </div>
  );
}
