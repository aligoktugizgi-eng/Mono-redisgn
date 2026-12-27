"use client";

import clsx from "clsx";
import { useRef, type PointerEvent, type ReactNode } from "react";
import { gsap, motionOk, useGSAP } from "@/lib/gsap";

export interface CompareLabels {
  before: string;
  after: string;
  compare: string;
}

interface CompareProps {
  /** Two pictures taken from the same place. */
  before: ReactNode;
  after: ReactNode;
  labels: CompareLabels;
  /** What stands on both of them. */
  children?: ReactNode;
  /** Where the picture stands in the window when the line sets off by itself, and how many seconds it waits then. */
  start?: string;
  wait?: number;
  className?: string;
}

/**
 * One floor in two states. Visitors draw the line between them across the picture, by mouse, by touch or with the arrow
 * keys. Reading direction decides which side is earlier.
 */
export function Compare({ before, after, labels, children, start = "clamp(top 45%)", wait = 0, className = "h-[min(86svh,56rem)]" }: CompareProps) {
  const frame = useRef<HTMLDivElement>(null);
  const range = useRef<HTMLInputElement>(null);
  /** Where a finger or the mouse went down, until it is let go. */
  const grip = useRef<{ x: number; y: number; dragging: boolean }>(null);
  /** Moves the line, in percent of the width from the side where reading starts. */
  const cut = (to: number, duration = 0.45) => gsap.to(frame.current, { "--cut": `${to}%`, duration, ease: "power3.out", overwrite: true });

  // It wipes across once by itself, which shows what the line is for.
  useGSAP(
    () => {
      gsap.matchMedia().add(motionOk, () => {
        gsap.fromTo(
          frame.current,
          { "--cut": "100%" },
          { "--cut": "50%", duration: 2.2, delay: wait, ease: "power3.inOut", scrollTrigger: { trigger: frame.current, start, once: true } },
        );
      });
    },
    { scope: frame },
  );

  const follow = ({ clientX, currentTarget }: PointerEvent<HTMLElement>) => {
    const { left, width } = currentTarget.getBoundingClientRect();
    const share = (clientX - left) / width;
    const to = gsap.utils.clamp(0, 100, 100 * (getComputedStyle(currentTarget).direction === "rtl" ? 1 - share : share));
    if (range.current) range.current.value = String(Math.round(to));
    cut(to, 0.28);
  };

  return (
    <div
      ref={frame}
      style={{ "--cut": "50%" } as React.CSSProperties}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        // A finger may be about to scroll the page. It moves the line once it goes sideways, or on a tap.
        const dragging = event.pointerType === "mouse";
        grip.current = { x: event.clientX, y: event.clientY, dragging };
        if (dragging) follow(event);
      }}
      onPointerMove={(event) => {
        const held = grip.current;
        if (!held) return;
        const sideways = Math.abs(event.clientX - held.x);
        held.dragging ||= sideways > 6 && sideways > Math.abs(event.clientY - held.y);
        if (held.dragging) follow(event);
      }}
      onPointerUp={(event) => {
        if (grip.current) follow(event);
        grip.current = null;
      }}
      onPointerCancel={() => {
        grip.current = null;
      }}
      className={clsx("group/compare relative isolate cursor-ew-resize touch-pan-y overflow-hidden select-none", className)}
    >
      {before}
      <div className="absolute inset-0 [clip-path:inset(0_0_0_var(--cut))] rtl:[clip-path:inset(0_var(--cut)_0_0)]">{after}</div>
      {children}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-jet/80 to-transparent" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 start-(--cut) w-px bg-soft/80">
        <span className="absolute top-1/2 left-1/2 grid h-14 w-9 -translate-1/2 place-items-center rounded-cut bg-soft text-jet transition-[scale] duration-300 ease-level group-active/compare:scale-90 group-has-focus-visible/compare:outline-2 group-has-focus-visible/compare:outline-offset-4 group-has-focus-visible/compare:outline-soft">
          <svg width="18" height="12" viewBox="0 0 18 12" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M6 1 1 6l5 5M12 1l5 5-5 5" />
          </svg>
        </span>
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-between px-edge pb-8 text-h3 font-[560] [font-stretch:112%] lg:pb-10">
        <span>{labels.before}</span>
        <span>{labels.after}</span>
      </div>
      <input ref={range} type="range" min={0} max={100} step={2} defaultValue={50} aria-label={labels.compare} onChange={(event) => cut(Number(event.target.value))} className="pointer-events-none absolute inset-0 size-full opacity-0" />
    </div>
  );
}
