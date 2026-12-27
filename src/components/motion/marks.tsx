import clsx from "clsx";
import type { ReactNode } from "react";

/**
 * Marks for page-motion.tsx, which brings them to life once the page is interactive.
 * They are plain server HTML: without scripts, or with reduced motion, the content is simply there.
 *
 * Inside a Reveal, mark what should move:
 *   data-reveal           rises and fades, one after another
 *   data-reveal="lines"   a heading, each line from behind its own baseline
 *   data-reveal="rule"    a line drawn from the reading side
 *   data-reveal="figure"  a number, whose digits roll into place
 *   data-reveal="picture" a picture, uncovered from the bottom up while its camera comes to rest
 *
 * Anywhere:
 *   data-words            a statement, whose words light up one by one as it is scrolled past
 *   data-pass             a picture taller than its frame, which passes behind it a little slower than the page
 *   data-opens            a picture as wide as the window, which opens from a slit as it comes up
 *   data-track            gets --p, which runs from 0 to 1 as it is scrolled past. It is 1 where nothing moves
 *   data-lamp             see Lamp
 *   data-stack            the slabs in it stick, and each goes back into the dark as the next is laid over it
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div data-reveal-block className={className}>
      {children}
    </div>
  );
}

/**
 * A work light behind the mouse. Lay it over a photograph and under the text, in a box that isolates its colours:
 * it raises the exposure of what is below it, so black stays black and only the wet floor and the steel light up.
 */
export function Lamp({ className }: { className?: string }) {
  return (
    <span data-lamp aria-hidden="true" className={clsx("pointer-events-none invisible absolute inset-0 overflow-hidden mix-blend-color-dodge", className)}>
      <span className="absolute top-0 left-0 size-176 rounded-full bg-radial from-[#6f7377] from-0% to-black to-70% opacity-0" />
    </span>
  );
}

interface DriftProps {
  children: ReactNode;
  className?: string;
  /** How far it moves while its section leaves the screen, in percent of its own height. */
  by: number;
  /** Opacity it ends on. */
  to?: number;
}

/** Travels at its own speed as the section scrolls away, which gives depth. Mouse and trackpad only. */
export function Drift({ children, className, by, to = 1 }: DriftProps) {
  return (
    <div data-drift={by} data-drift-to={to} className={className}>
      {children}
    </div>
  );
}
