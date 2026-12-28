"use client";

import clsx from "clsx";
import Image from "next/image";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { ArrowIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";

export interface BrandPanel {
  name: string;
  logo?: { src: string; width: number; height: number };
  photo: string;
  short: string;
  field: string;
  visit: { href: string; label: string };
  related: { href: string; label: string; page: string };
}

/** How much wider the open panel is than a closed one. */
const WIDER = 3.4;

/** Four tall pictures side by side. The one pointed at opens and shows what the brand does. On small screens all of them stand open, one below the other. */
export function BrandPanels({ items }: { items: BrandPanel[] }) {
  const [active, setActive] = useState(0);
  const joints = `${3 * (items.length - 1)}px`;
  return (
    <ul
      style={{ "--opened": `calc((100cqw - ${joints}) * ${WIDER / (WIDER + items.length - 1)})` } as CSSProperties}
      className="@container flex flex-col gap-[3px] overflow-hidden rounded-cut lg:h-[min(76svh,44rem)] lg:flex-row"
    >
      {items.map(({ name, logo, photo, short, field, visit, related }, i) => {
        const open = i === active;
        return (
          <li
            key={name}
            onPointerEnter={(event) => event.pointerType === "mouse" && setActive(i)}
            style={{ "--grow": open ? WIDER : 1 } as CSSProperties}
            className="group/panel relative isolate min-w-0 overflow-hidden bg-jet-raised sm:max-lg:min-h-112 lg:grow-(--grow) lg:basis-0 lg:transition-[flex-grow] lg:duration-900 lg:ease-level"
          >
            {/* On a phone the picture stands above the words, on a tablet beside them. */}
            <div className="relative -z-10 aspect-5/4 overflow-hidden sm:absolute sm:inset-y-0 sm:start-[34%] sm:end-0 sm:aspect-auto lg:start-0">
              {/* Always as wide as the open panel. So the picture stands still, and opening uncovers more of it. */}
              <div
                className={clsx(
                  "absolute inset-0 lg:right-auto lg:left-1/2 lg:w-(--opened) lg:-translate-x-1/2 lg:transition-[scale,opacity] lg:duration-1200 lg:ease-level lg:will-change-transform",
                  !open && "lg:scale-106 lg:opacity-50",
                )}
              >
                <Photo name={photo} sizes="(min-width: 64rem) 72vw, (min-width: 40rem) 100vw, 120vw" />
              </div>
              <div className="absolute inset-0 bg-linear-to-t from-jet-raised to-transparent to-50% sm:max-lg:ltr:bg-linear-to-r sm:max-lg:rtl:bg-linear-to-l lg:foot" />
            </div>

            {/* Its name, upright while it is closed. */}
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setActive(i)}
              onFocus={() => setActive(i)}
              className={clsx("absolute inset-0 flex items-end justify-center pb-8 max-lg:hidden focus-visible:outline-offset-[-4px]", open && "pointer-events-none")}
            >
              <span
                className={clsx(
                  "text-h3 font-[560] whitespace-nowrap transition-opacity [font-stretch:112%] [writing-mode:vertical-rl] ltr:rotate-180",
                  // One of the two names at a time: this one goes before the text comes, and comes after the text has gone.
                  open ? "opacity-0 duration-150" : "delay-300 duration-500",
                )}
              >
                {name}
              </span>
            </button>

            <div
              className={clsx(
                "inset-x-0 bottom-0 -mt-8 p-6 pt-0 sm:absolute sm:mt-0 sm:w-1/2 sm:p-7 lg:w-[min(42rem,60vw)] lg:p-9 lg:transition-[opacity,visibility,translate] lg:ease-level",
                open ? "lg:delay-250 lg:duration-700" : "lg:invisible lg:translate-y-4 lg:opacity-0 lg:duration-120",
              )}
            >
              {logo && <Image src={logo.src} width={logo.width} height={logo.height} alt="" sizes="12rem" className="mb-6 h-8 w-auto opacity-90" />}
              <h2 className="text-h2">{name}</h2>
              <p className="mt-3 max-w-lg text-lead text-soft/85">{short}</p>
              <p className="mt-2 max-w-lg text-muted">{field}</p>
              <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-3">
                <a href={visit.href} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-3 font-medium">
                  <span className="link-line">{visit.label}</span>
                  <span className="sr-only">{name}</span>
                  <ArrowIcon className="-rotate-45 text-muted rtl:rotate-45" />
                </a>
                <Link href={related.href} className="inline-flex min-h-11 items-center gap-3 font-medium">
                  <span className="sr-only">{related.label}: </span>
                  <span className="link-line">{related.page}</span>
                  <ArrowIcon className="text-muted" />
                </Link>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
