"use client";

import clsx from "clsx";
import Link from "next/link";
import type { RefObject } from "react";
import { ButtonLink } from "@/components/ui/button";
import { ChevronIcon, CloseIcon } from "@/components/ui/icons";
import { expertiseNav, isWithin, mainNav, routes, type Locale } from "@/lib/routes";
import { site } from "@/lib/site";
import { LanguageSwitch } from "./language-switch";
import { Logo } from "./logo";
import type { NavText } from "./navbar";

interface MobileMenuProps {
  ref: RefObject<HTMLDialogElement | null>;
  locale: Locale;
  text: NavText;
  pathname: string;
}

/** Native modal dialog: the browser handles focus, Escape and the inert page behind it. */
export function MobileMenu({ ref, locale, text, pathname }: MobileMenuProps) {
  const row = "flex min-h-14 flex-1 items-center text-[1.375rem] font-medium leading-tight";

  return (
    <dialog
      ref={ref}
      aria-label={text.nav.label}
      // Closes on any link, including a link to the page already open.
      onClick={(event) => {
        if ((event.target as Element).closest("a")) ref.current?.close();
      }}
      className="menu-sheet fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-jet text-soft lg:hidden"
    >
      <div className="flex min-h-full flex-col px-gutter pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="sticky top-0 z-10 -mx-gutter flex h-header shrink-0 items-center justify-between bg-jet px-gutter">
          <Logo />
          <button
            type="button"
            aria-label={text.nav.close}
            onClick={() => ref.current?.close()}
            className="-me-3 grid size-12 place-items-center"
          >
            <CloseIcon />
          </button>
        </div>

        <nav aria-label={text.nav.label} className="mt-2">
          <ul className="divide-y divide-line border-y border-line">
            {mainNav.map((key) => {
              const active = isWithin(pathname, key, locale);
              if (key !== "expertise") {
                return (
                  <li key={key}>
                    <Link
                      href={routes[key][locale]}
                      aria-current={active ? "page" : undefined}
                      className={clsx(row, active ? "text-soft" : "text-soft/70")}
                    >
                      {text.routes[key]}
                    </Link>
                  </li>
                );
              }
              return (
                <li key={key}>
                  <details className="group">
                    <summary className={clsx(row, "cursor-pointer list-none justify-between [&::-webkit-details-marker]:hidden", active ? "text-soft" : "text-soft/70")}>
                      {text.routes[key]}
                      <ChevronIcon className="text-muted transition-[rotate] duration-200 group-open:rotate-180" />
                    </summary>
                    <ul className="pb-4">
                      {[...expertiseNav, key].map((item) => (
                        <li key={item}>
                          <Link
                            href={routes[item][locale]}
                            aria-current={pathname === routes[item][locale] ? "page" : undefined}
                            className={clsx("flex min-h-11 items-center", item === key ? "text-soft" : "text-muted")}
                          >
                            {item === key ? text.nav.all : text.routes[item]}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="mt-auto pt-10">
          <LanguageSwitch locale={locale} label={text.nav.language} full />
          <ButtonLink href={routes.contact[locale]} size="lg" arrow className="mt-3 w-full">
            {text.routes.contact}
          </ButtonLink>
          <a href={site.phone.href} dir="ltr" className="mt-2 flex min-h-12 items-center justify-center text-muted">
            {site.phone.label}
          </a>
        </div>
      </div>
    </dialog>
  );
}
