"use client";

import clsx from "clsx";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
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

/** Four tall pictures side by side. The one pointed at opens and shows what the brand does. On a phone all of them stand open, one below the other. */
export function BrandPanels({ items }: { items: BrandPanel[] }) {
  const [active, setActive] = useState(0);
  return (
    <ul className="flex flex-col gap-[3px] overflow-hidden rounded-cut lg:h-[min(76svh,44rem)] lg:flex-row">
      {items.map(({ name, logo, photo, short, field, visit, related }, i) => {
        const open = i === active;
        return (
          <li
            key={name}
            onPointerEnter={(event) => event.pointerType === "mouse" && setActive(i)}
            className={clsx(
              "group/panel relative isolate min-w-0 overflow-hidden bg-jet-raised max-lg:min-h-124 lg:basis-0 lg:transition-[flex-grow] lg:duration-900 lg:ease-level",
              open ? "lg:grow-[3.4]" : "lg:grow",
            )}
          >
            <Photo
              name={photo}
              sizes="(min-width: 64rem) 95vw, 180vw"
              className={clsx("-z-20 transition-[scale,opacity] duration-1200 ease-level", !open && "lg:scale-108 lg:opacity-45")}
            />
            <div className="absolute inset-0 -z-10 bg-linear-to-t from-jet via-jet/60 via-45% to-jet/15" />

            {/* Its name, upright while it is closed. */}
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setActive(i)}
              onFocus={() => setActive(i)}
              className={clsx("absolute inset-0 text-start max-lg:hidden focus-visible:outline-offset-[-4px]", open && "pointer-events-none")}
            >
              <span
                className={clsx(
                  "absolute inset-x-0 bottom-8 mx-auto w-fit text-h3 font-[560] whitespace-nowrap transition-opacity duration-500 [font-stretch:112%] [writing-mode:vertical-rl] ltr:rotate-180",
                  open && "opacity-0",
                )}
              >
                {name}
              </span>
            </button>

            <div
              className={clsx(
                "absolute inset-x-0 bottom-0 p-6 sm:p-7 lg:w-[min(42rem,60vw)] lg:p-9 lg:transition-[opacity,visibility,translate] lg:duration-700 lg:ease-level",
                open ? "lg:delay-250" : "lg:invisible lg:translate-y-4 lg:opacity-0 lg:duration-200",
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
