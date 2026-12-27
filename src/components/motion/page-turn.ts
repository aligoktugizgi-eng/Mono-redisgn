import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { motionOk } from "@/lib/gsap";

/** Longest the old page may stand still while the next one loads, in milliseconds. After that it changes plainly. */
const patience = 900;

/**
 * Lays the next page over this one, like the next layer of a floor. Going back up lifts it off again.
 * The browser holds a picture of both pages, so neither has to be kept alive. Where it cannot do that, or
 * for visitors who prefer less motion, the page simply changes. How it looks: "Change of page" in globals.css.
 */
export function usePageTurn() {
  const router = useRouter();
  const pathname = usePathname();
  const arrived = useRef<(() => void) | null>(null);

  // The new page stands, scrolled to its top.
  useLayoutEffect(() => {
    arrived.current?.();
    arrived.current = null;
  }, [pathname]);

  useEffect(() => {
    if (!("startViewTransition" in document)) return;
    const { dataset } = document.documentElement;
    let current: ViewTransition | undefined;

    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest("a");
      if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (link.origin !== location.origin || link.pathname === location.pathname) return;
      // Another language is another document. See LanguageSwitch.
      if (link.hreflang || link.target || link.download || !window.matchMedia(motionOk).matches) return;

      // Next leaves a click alone that has been dealt with.
      event.preventDefault();
      dataset.turn = location.pathname.startsWith(link.pathname) ? "lift" : "lay";
      const turn = document.startViewTransition(
        () =>
          new Promise<void>((done) => {
            arrived.current = done;
            router.push(link.pathname + link.search + link.hash);
          }),
      );
      current = turn;
      const late = setTimeout(() => turn.skipTransition(), patience);
      turn.updateCallbackDone.finally(() => clearTimeout(late));
      // Skipped, or cut short by a quick second click. The page has still changed.
      turn.ready.catch(() => {});
      turn.finished.finally(() => {
        if (current === turn) delete dataset.turn;
      });
    };
    // Before Next sees the click.
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, [router]);
}
