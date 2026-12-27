"use client";

import clsx from "clsx";
import Link from "next/link";
import { useId, useState } from "react";
import { Deck } from "@/components/ui/deck";
import { ArrowIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";

export interface ShowcaseItem {
  title: string;
  note?: string;
  text: string;
  photo: string;
  links?: { href: string; label: string }[];
}

/** A list with one entry open at a time. Beside it, or inside it on a phone, the picture that belongs to that entry. */
export function Showcase({ items }: { items: ShowcaseItem[] }) {
  const [active, setActive] = useState(0);
  const id = useId();
  return (
    <div className="grid gap-x-16 lg:grid-cols-[1.05fr_1fr]">
      <ul className="border-b border-line-strong">
        {items.map(({ title, note, text, photo, links }, i) => {
          const open = i === active;
          return (
            <li key={title} className="border-t border-line-strong">
              <button
                type="button"
                aria-expanded={open}
                aria-controls={`${id}-${i}`}
                onClick={() => setActive(i)}
                className={clsx(
                  "group/item flex w-full items-baseline justify-between gap-6 py-5 text-start transition-colors duration-300 outline-offset-0",
                  open ? "text-soft" : "text-muted hover:text-soft",
                )}
              >
                <span className="text-h3 font-[560] [font-stretch:112%]">{title}</span>
                {note && <span className="shrink-0 text-end text-small text-muted max-sm:max-w-[9rem]">{note}</span>}
              </button>
              <div id={`${id}-${i}`} inert={!open} className={clsx("grid transition-[grid-template-rows] duration-500 ease-level", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                <div className={clsx("min-h-0 overflow-hidden transition-opacity duration-500", open ? "opacity-100" : "opacity-0")}>
                  <div className="relative mb-5 aspect-16/10 overflow-hidden rounded-cut lg:hidden">
                    <Photo name={photo} sizes="100vw" />
                  </div>
                  <p className="max-w-prose text-muted">{text}</p>
                  {links ? (
                    <ul className="flex flex-wrap gap-x-7 pt-3 pb-5">
                      {links.map(({ href, label }) => (
                        <li key={href}>
                          <Link href={href} className="inline-flex min-h-11 items-center gap-3 font-medium">
                            <span className="link-line">{label}</span>
                            <ArrowIcon className="text-muted" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="h-7" />
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <Deck photos={items.map((item) => item.photo)} active={active} sizes="45vw" className={clsx("rounded-cut max-lg:hidden lg:sticky lg:top-28", items.length > 5 ? "lg:h-[min(70svh,38rem)]" : "lg:h-[min(62svh,30rem)]")} />
    </div>
  );
}
