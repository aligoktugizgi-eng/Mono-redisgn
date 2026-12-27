"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { ChevronIcon, MenuIcon } from "@/components/ui/icons";
import { Container } from "@/components/ui/section";
import type { Dictionary } from "@/lib/dictionary";
import { expertiseNav, isWithin, mainNav, routes, type Locale } from "@/lib/routes";
import { LanguageSwitch } from "./language-switch";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";

export type NavText = Pick<Dictionary, "routes" | "expertise" | "nav">;

export function Navbar({ locale, text }: { locale: Locale; text: NavText }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [panel, setPanel] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // A new page always starts with both menus closed.
  useEffect(() => {
    setPanel(false);
    menu.current?.close();
  }, [pathname]);

  useEffect(() => {
    if (!panel) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setPanel(false);
      toggle.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setPanel(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [panel]);

  const solid = scrolled || panel;

  return (
    <header
      ref={header}
      onPointerLeave={(event) => event.pointerType === "mouse" && setPanel(false)}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setPanel(false);
      }}
      className={clsx(
        "fixed inset-x-0 top-0 z-50 border-b transition-colors duration-300",
        // Never fully opaque: behind a solid bar, Chrome cuts the same height off the other end of a 3D canvas.
        "before:absolute before:inset-0 before:-z-10 before:bg-jet/98 before:transition-opacity before:duration-300",
        "lg:before:bg-jet/80 lg:before:backdrop-blur-xl",
        solid ? "border-line" : "border-transparent before:opacity-0",
      )}
    >
      <Container className="flex h-header items-center justify-between gap-5 xl:gap-6">
        <Link href={routes.home[locale]} aria-label={`Monoblok, ${text.routes.home}`} className="flex min-h-11 shrink-0 items-center">
          {/* Between 1024 and 1280px the Turkish menu needs the room. */}
          <Logo className="lg:max-xl:w-[124px]" />
        </Link>

        <nav aria-label={text.nav.label} className="hidden lg:block">
          <ul className="flex items-center gap-4 xl:gap-8">
            {mainNav.map((key) => {
              const active = isWithin(pathname, key, locale);
              const hasPanel = key === "expertise";
              return (
                <li
                  key={key}
                  className="flex items-center"
                  onPointerEnter={(event) => event.pointerType === "mouse" && setPanel(hasPanel)}
                >
                  <Link
                    href={routes[key][locale]}
                    aria-current={active ? "page" : undefined}
                    className={clsx(
                      "relative flex h-header items-center text-small font-medium transition-colors hover:text-soft xl:text-[0.9375rem]",
                      "after:absolute after:inset-x-0 after:bottom-[-1px] after:h-px after:bg-soft after:transition-[scale] after:duration-300",
                      active ? "text-soft" : "text-muted after:scale-x-0",
                    )}
                  >
                    {text.routes[key]}
                  </Link>
                  {hasPanel && (
                    <button
                      ref={toggle}
                      type="button"
                      aria-expanded={panel}
                      aria-controls="expertise-panel"
                      aria-label={text.nav.submenu}
                      // Hovering has already opened it for a mouse, so only touch and keyboard toggle.
                      onClick={({ nativeEvent }) =>
                        setPanel((open) => (nativeEvent as PointerEvent).pointerType === "mouse" || !open)
                      }
                      className="-me-3 grid size-9 place-items-center text-muted transition-colors hover:text-soft"
                    >
                      <ChevronIcon className={clsx("size-4 transition-[rotate] duration-200", panel && "rotate-180")} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-4">
          <div className="hidden lg:block">
            <LanguageSwitch locale={locale} label={text.nav.language} />
          </div>
          <ButtonLink href={routes.contact[locale]} className="max-lg:hidden">
            {text.routes.contact}
          </ButtonLink>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={text.nav.open}
            onClick={() => menu.current?.showModal()}
            className="-me-3 flex min-h-12 items-center gap-3 px-3 font-medium lg:hidden"
          >
            {text.nav.menu}
            <MenuIcon />
          </button>
        </div>
      </Container>

      {/* Hidden by visibility, which also takes its links out of the tab order. */}
      <div
        id="expertise-panel"
        className={clsx(
          "absolute inset-x-0 top-full -z-10 hidden border-y border-line bg-jet-soft/98 transition-[opacity,translate,visibility] duration-250 ease-level lg:block",
          !panel && "invisible -translate-y-2 opacity-0",
        )}
      >
        <Container className="py-8">
          <ul className="-mx-4 grid grid-cols-3 gap-x-4 gap-y-1 xl:grid-cols-4">
            {expertiseNav.map((key) => (
              <li key={key}>
                <Link
                  href={routes[key][locale]}
                  className="block h-full rounded-cut p-4 transition-colors hover:bg-navy-2"
                  aria-current={isWithin(pathname, key, locale) ? "page" : undefined}
                >
                  <span className="block font-medium">{text.routes[key]}</span>
                  <span className="mt-1 block text-small text-muted">{text.expertise[key]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </div>

      <MobileMenu ref={menu} locale={locale} text={text} pathname={pathname} />
    </header>
  );
}
