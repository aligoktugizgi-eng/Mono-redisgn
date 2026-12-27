"use client";

import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { gsap, motionOk, ScrollTrigger, scrollMotionOk, SplitText, useGSAP } from "@/lib/gsap";
import { usePageTurn } from "./page-turn";

/**
 * All motion outside the 3D scenes: weighted scrolling, section entrances, depth on scroll and the change of page.
 * Lenis, ScrollTrigger and every tween run on GSAP's one clock, so nothing trails a frame behind.
 */
export default function PageMotion() {
  const pathname = usePathname();
  const scroller = useRef<Lenis | null>(null);
  usePageTurn();

  // Touch screens keep their own scrolling, which is smoother there than any script.
  useGSAP(() => {
    gsap.matchMedia().add(scrollMotionOk, () => {
      const lenis = new Lenis({
        lerp: 0.095,
        anchors: true,
        stopInertiaOnNavigate: true,
        // The open menu scrolls by itself.
        prevent: (node) => node instanceof HTMLDialogElement,
      });
      const tick = (seconds: number) => lenis.raf(seconds * 1000);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      scroller.current = lenis;
      return () => {
        gsap.ticker.remove(tick);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.destroy();
        scroller.current = null;
      };
    });
  });

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add(motionOk, () => {
        const undo = gsap.utils.toArray<HTMLElement>("[data-reveal-block]").flatMap(reveal);
        gsap.utils.toArray<HTMLElement>("[data-lamps]").forEach(light);
        return () => undo.forEach((restore) => restore());
      });
      media.add(scrollMotionOk, () => gsap.utils.toArray<HTMLElement>("[data-drift]").forEach(drift));
    },
    { dependencies: [pathname], revertOnUpdate: true },
  );

  // Links marked data-glide travel down the page. With a mouse or trackpad, Lenis sees to it.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>("a[data-glide]");
      const target = link && document.getElementById(link.hash.slice(1));
      if (!target || scroller.current || !window.matchMedia(motionOk).matches) return;
      event.preventDefault();
      target.scrollIntoView({ behavior: "smooth" });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // A new page has another height, and web fonts can move lines.
  useEffect(() => {
    let current = true;
    scroller.current?.resize();
    document.fonts?.ready.then(() => current && ScrollTrigger.refresh());
    return () => {
      current = false;
    };
  }, [pathname]);

  return null;
}

/** Blocks already on screen are left alone, so nothing a visitor is reading can blink. Returns what puts the page back. */
function reveal(block: HTMLElement): (() => void)[] {
  if (block.getBoundingClientRect().top < window.innerHeight) return [];
  const marked = gsap.utils.toArray<HTMLElement>("[data-reveal]", block);
  const of = (...kinds: string[]) => marked.filter(({ dataset }) => kinds.includes(dataset.reveal ?? ""));
  const scrollTrigger = (start = "clamp(top 80%)") => ({ trigger: block, start, once: true });
  const headings = of("lines");

  for (const heading of headings) {
    SplitText.create(heading, {
      type: "lines",
      mask: "lines",
      linesClass: "reveal-line",
      autoSplit: true,
      onSplit: ({ lines }) =>
        gsap.from(lines, { yPercent: 115, duration: 1.25, stagger: 0.1, ease: "power4.out", scrollTrigger: scrollTrigger() }),
    });
  }

  const rising = of("", "true");
  if (rising.length) {
    gsap.from(rising, {
      autoAlpha: 0,
      y: 28,
      delay: headings.length ? 0.18 : 0,
      stagger: 0.085,
      clearProps: "transform,opacity,visibility",
      scrollTrigger: scrollTrigger(),
    });
  }

  const rules = of("rule");
  if (rules.length) {
    gsap.from(rules, {
      scaleX: 0,
      transformOrigin: document.documentElement.dir === "rtl" ? "right center" : "left center",
      duration: 1.6,
      ease: "power3.inOut",
      clearProps: "transform",
      // As soon as it shows. The footer's line sits too low on the page to climb any higher.
      scrollTrigger: scrollTrigger("top 96%"),
    });
  }

  return of("figure").map((figure, i) => roll(figure, 0.12 * i, scrollTrigger()));
}

/** Digits roll into place, like those of a measuring instrument. Returns what puts the plain text back. */
function roll(figure: HTMLElement, delay: number, scrollTrigger: ScrollTrigger.Vars) {
  const text = figure.textContent ?? "";
  const make = (name: string, parent: Element) => {
    const span = document.createElement("span");
    span.className = name;
    parent.append(span);
    return span;
  };
  const restore = () => {
    figure.textContent = text;
  };
  figure.textContent = "";
  make("sr-only", figure).textContent = text;
  const shown = make("", figure);
  shown.ariaHidden = "true";
  const strips: HTMLElement[] = [];
  for (const piece of text.split(/(\d+)/)) {
    if (!/^\d/.test(piece)) {
      shown.append(piece);
      continue;
    }
    const digits = make("", shown);
    // Digits run from left to right in every language.
    digits.dir = "ltr";
    for (const digit of piece) {
      const strip = make("", make("reel", digits));
      strip.textContent = Array.from({ length: 11 + Number(digit) }, (_, n) => n % 10).join("\n");
      strips.push(strip);
    }
  }
  gsap.to(strips, {
    yPercent: (_, strip: HTMLElement) => -100 * (1 - 1 / (strip.textContent ?? "").split("\n").length),
    duration: 2.1,
    delay,
    stagger: 0.16,
    ease: "power4.inOut",
    onComplete: restore,
    scrollTrigger,
  });
  return restore;
}

/** The lamps over the floor behind the call to action come on as it scrolls into view, from the far end. */
function light(floor: HTMLElement) {
  if (floor.getBoundingClientRect().top < window.innerHeight) return;
  gsap.fromTo(
    floor,
    { "--lit": 0 },
    { "--lit": 1, duration: 2.8, ease: "power2.inOut", scrollTrigger: { trigger: floor, start: "clamp(top 72%)", once: true } },
  );
}

function drift(layer: HTMLElement) {
  gsap.to(layer, {
    yPercent: Number(layer.dataset.drift),
    opacity: Number(layer.dataset.driftTo),
    ease: "none",
    scrollTrigger: { trigger: layer.closest("[data-drift-scope]") ?? layer.closest("section"), start: "top top", end: "bottom top", scrub: true },
  });
}
