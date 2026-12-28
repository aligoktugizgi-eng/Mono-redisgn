"use client";

import clsx from "clsx";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Deck } from "@/components/ui/deck";
import { ArrowIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";

export interface PortfolioItem {
  id: string;
  href: string;
  name: string;
  category: string;
  short: string;
  logo: { src: string; width: number; height: number };
  photo: string;
  group?: string;
}

interface PortfolioProps {
  items: PortfolioItem[];
  /** The first one shows everything. */
  groups: { id: string; label: string }[];
  label: string;
}

/** All product lines as one list. Beside it, the picture of the line pointed at. The groups fold the others away. */
export function Portfolio({ items, groups, label }: PortfolioProps) {
  const [group, setGroup] = useState(groups[0]!.id);
  const [active, setActive] = useState(0);
  const all = group === groups[0]!.id;
  const matches = (item: PortfolioItem) => all || item.group === group;
  const { short, logo } = items[active]!;

  return (
    <div>
      <div role="group" aria-label={label} className="mb-8 flex flex-wrap gap-2 lg:mb-10">
        {groups.map(({ id, label: name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === group}
            onClick={() => {
              setGroup(id);
              setActive(Math.max(0, items.findIndex((item) => id === groups[0]!.id || item.group === id)));
            }}
            className={clsx(
              "min-h-11 rounded-cut border px-4 text-small font-medium transition-colors",
              id === group ? "border-soft bg-soft text-jet" : "border-line-strong text-muted hover:border-control hover:text-soft",
            )}
          >
            {name}
          </button>
        ))}
      </div>

      <div className="grid gap-x-16 lg:grid-cols-[1.15fr_1fr]">
        <ul className="group/list border-b border-line-strong">
          {items.map((item, i) => {
            const shown = matches(item);
            return (
              <li
                key={item.id}
                inert={!shown}
                className={clsx("grid transition-[grid-template-rows,opacity] duration-500 ease-level", shown ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0")}
              >
                <div className="min-h-0 overflow-hidden">
                  <Link
                    href={item.href}
                    onPointerEnter={(event) => event.pointerType === "mouse" && setActive(i)}
                    onFocus={() => setActive(i)}
                    className={clsx(
                      "group/item grid grid-cols-[4.5rem_1fr_auto] items-center gap-x-5 border-t border-line-strong py-3 transition-colors duration-300 focus-visible:outline-offset-[-3px]",
                      "lg:grid-cols-[1fr_auto_auto] lg:items-baseline lg:py-4",
                      i === active ? "lg:text-soft" : "lg:text-muted",
                    )}
                  >
                    <span className="relative block aspect-square overflow-hidden rounded-cut lg:hidden">
                      <Photo name={item.photo} sizes="7rem" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-h3 font-[560] [font-stretch:112%] lg:text-h2">{item.name}</span>
                      <span className="mt-0.5 block text-small text-muted lg:hidden">{item.category}</span>
                    </span>
                    <span className="text-end text-small text-muted max-lg:hidden">{item.category}</span>
                    <ArrowIcon
                      className={clsx(
                        "text-muted transition-[opacity,translate,color] duration-300 lg:self-center",
                        i === active ? "lg:text-soft" : "lg:-translate-x-2 lg:opacity-0 rtl:lg:translate-x-2",
                      )}
                    />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="max-lg:hidden">
          <div className="sticky top-28 flex h-[min(74svh,40rem)] flex-col">
            <Deck photos={items.map((item) => item.photo)} active={active} sizes="max(45vw, 50rem)" className="grow rounded-cut" />
            <div key={active} className="flex min-h-32 animate-focus items-start gap-8 pt-6">
              <Image src={logo.src} width={logo.width} height={logo.height} alt="" sizes="12rem" className="max-h-12 w-32 shrink-0 object-contain object-left rtl:object-right" />
              <p className="text-muted">{short}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
