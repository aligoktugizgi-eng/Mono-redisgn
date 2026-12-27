"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ButtonLink } from "@/components/ui/button";
import { ArrowIcon, ChevronIcon, MenuIcon } from "@/components/ui/icons";
import { Deck } from "@/components/ui/deck";
import { Container } from "@/components/ui/section";
import type { Dictionary } from "@/lib/dictionary";
import { expertisePhoto } from "@/lib/photos";
import { expertiseNav, isWithin, mainNav, routes, services, systems, type Locale } from "@/lib/routes";
import { LanguageSwitch } from "./language-switch";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";

export type NavText = Pick<Dictionary, "routes" | "expertise" | "nav">;

/** The two halves of the expertise panel. Their titles lead to the same halves of the expertise page. */
export const expertiseGroups = [
  // The first scene of the film there.
  { name: "systems", keys: systems, hash: "#coating" },
  { name: "services", keys: services, hash: "#services" },
] as const;

export function Navbar({ locale, text }: { locale: Locale; text: NavText }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [panel, setPanel] = useState(false);
  /** The picture in the panel. None is loaded before the panel is first opened. */
  const [picture, setPicture] = useState<number>();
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

  if (panel && picture === undefined) setPicture(0);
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
        "before:absolute before:inset-0 before:-z-10 before:bg-jet/99.5 before:transition-opacity before:duration-300",
        "bar:before:bg-jet/80 bar:before:backdrop-blur-xl",
        solid ? "border-line" : "border-transparent before:opacity-0",
      )}
    >
      <Container className="flex h-header items-center justify-between gap-5 xl:gap-6">
        <Link href={routes.home[locale]} aria-label={`Monoblok, ${text.routes.home}`} className="flex min-h-11 shrink-0 items-center">
          {/* Below 1280px the Turkish menu needs the room. */}
          <Logo className="bar:max-xl:w-[124px]" />
        </Link>

        <nav aria-label={text.nav.label} className="hidden bar:block">
          <ul className="flex items-center gap-4 xl:gap-6 2xl:gap-8">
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
          <div className="hidden bar:block">
            <LanguageSwitch locale={locale} label={text.nav.language} />
          </div>
          <ButtonLink href={routes.contact[locale]} className="max-bar:hidden">
            {text.routes.contact}
          </ButtonLink>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={text.nav.open}
            onClick={() => menu.current?.showModal()}
            className="-me-3 flex min-h-12 items-center gap-3 px-3 font-medium bar:hidden"
          >
            {text.nav.menu}
            <MenuIcon />
          </button>
        </div>
      </Container>

      {/* Closed, it is hidden by visibility, which also takes its links out of the tab order. */}
      <div
        id="expertise-panel"
        data-open={panel || undefined}
        className="menu-panel absolute inset-x-0 top-full -z-10 hidden border-y border-line bg-jet-soft/99.5 bar:block"
      >
        <Container className="grid grid-cols-[1fr_1fr_0.9fr] gap-x-10 py-8 xl:gap-x-14">
          {expertiseGroups.map(({ name, keys, hash }) => (
            <div key={name}>
              <Link
                data-row
                href={routes.expertise[locale] + hash}
                className="inline-flex min-h-9 items-center text-small text-muted transition-colors hover:text-soft"
              >
                {text.nav[name]}
              </Link>
              <ul className="-mx-4 mt-1">
                {keys.map((key) => {
                  const at = expertiseNav.indexOf(key);
                  return (
                    <li key={key} data-row style={{ "--i": at + 1 } as CSSProperties}>
                      <Link
                        href={routes[key][locale]}
                        onPointerEnter={() => setPicture(at)}
                        onFocus={() => setPicture(at)}
                        className="block rounded-cut px-4 py-3 transition-colors hover:bg-navy-2"
                        aria-current={isWithin(pathname, key, locale) ? "page" : undefined}
                      >
                        <span className="block font-medium">{text.routes[key]}</span>
                        <span className="mt-0.5 block text-small text-muted">{text.expertise[key]}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <div data-row style={{ "--i": 4 } as CSSProperties} className="flex flex-col">
            {picture !== undefined && <Deck photos={expertiseNav.map((key) => expertisePhoto[key])} active={picture} sizes="26rem" className="min-h-60 grow rounded-cut" />}
            <Link
              href={routes.expertise[locale]}
              className="group/all mt-4 flex min-h-11 items-center justify-between gap-4 font-medium"
            >
              <span className="link-line">{text.nav.all}</span>
              <ArrowIcon className="text-muted transition-colors group-hover/all:text-soft" />
            </Link>
          </div>
        </Container>
      </div>

      <MobileMenu ref={menu} locale={locale} text={text} pathname={pathname} />
    </header>
  );
}
