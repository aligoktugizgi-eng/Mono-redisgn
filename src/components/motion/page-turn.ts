import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { motionOk } from "@/lib/gsap";

/** Longest the old page may stand still while the next one loads, in milliseconds. After that it changes plainly. */
const patience = 900;
/** Longest it waits for the picture at the top of the next page. */
const pictureTime = 450;
/** How long a film takes to come to rest before a match cut. */
const resting = 360;

/** Done once the opening picture of the page can be shown, or cannot be had soon enough. */
function pictured() {
  const picture = document.querySelector<HTMLImageElement>("[data-cover] img");
  return Promise.race([picture?.decode().catch(() => {}), new Promise((done) => setTimeout(done, pictureTime))]);
}

/** The words of the scene leave and its camera comes to rest, on the very picture the next page opens with. */
async function rest(link: Element) {
  const film = link.closest("section");
  if (!film) return;
  film.dataset.leaving = "";
  link.dispatchEvent(new Event("film-rest", { bubbles: true }));
  await new Promise((done) => setTimeout(done, resting));
}

/**
 * Lays the next page over this one, like the next layer of a floor. Going back up lifts it off again.
 * A link can ask for another way with data-turn: from the floor viewer, the model grows into the next page. From
 * a film of the floor, a match cut leads into it.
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
    let clicks = 0;

    const change = async (link: HTMLAnchorElement, turn: string) => {
      const click = ++clicks;
      if (turn === "match") await rest(link);
      // Another link has been clicked meanwhile.
      if (click !== clicks) return;
      dataset.turn = turn;
      const transition = document.startViewTransition(async () => {
        await new Promise<void>((done) => {
          arrived.current = done;
          router.push(link.pathname + link.search + link.hash);
        });
        // A menu that was still closing over the old page is gone from the new one.
        for (const menu of document.querySelectorAll("dialog:not([open])")) for (const change of menu.getAnimations({ subtree: true })) change.finish();
        await pictured();
      });
      current = transition;
      const late = setTimeout(() => transition.skipTransition(), patience);
      transition.updateCallbackDone.finally(() => clearTimeout(late));
      // Skipped, or cut short by a quick second click. The page has still changed.
      transition.ready.catch(() => {});
      transition.finished.finally(() => {
        if (current === transition) delete dataset.turn;
      });
    };

    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest("a");
      if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (link.origin !== location.origin || link.pathname === location.pathname) return;
      // Another language is another document. See LanguageSwitch.
      if (link.hreflang || link.target || link.download || !window.matchMedia(motionOk).matches) return;

      // Next leaves a click alone that has been dealt with.
      event.preventDefault();
      if (link.closest("[data-leaving]")) return;
      void change(link, link.dataset.turn ?? (location.pathname.startsWith(link.pathname) ? "lift" : "lay"));
    };
    // Before Next sees the click.
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, [router]);
}
