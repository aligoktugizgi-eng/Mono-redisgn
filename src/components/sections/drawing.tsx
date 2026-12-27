"use client";

import { useRef } from "react";
import { Framed } from "@/components/ui/framed";
import { gsap, motionOk, useGSAP } from "@/lib/gsap";
import type { Framing } from "@/lib/opening-picture";
import { Compare, type CompareLabels } from "./compare";

/** The same coating as in `floor`, drawn from the same place by assets/floor/drawing.ts. */
const files = { wide: "/images/floor-drawing-wide.svg", tall: "/images/floor-drawing-tall.svg" };

/** Where the left corner of each layer is, from the surface down, in percent of the sheet: across, halfway up and at its top. */
const corners = {
  wide: [[27.6, 23.3, 22.8], [28.3, 37.7, 35.9], [28.9, 49.8, 49.5], [29.6, 63.6, 58.8]],
  tall: [[7.1, 21.6, 21.1], [8.6, 37.4, 35.9], [9.9, 51.1, 50.8], [11.3, 65.8, 61.8]],
} as const;

/** Seconds: from one layer to the next, and until the floor is uncovered. */
const pace = { next: 0.45, floor: 2.7 };
/** Where the frame stands in the window when the pen sets out. */
const start = "clamp(top 62%)";

interface DrawingProps {
  floor: Framing;
  /** The layers from the surface down, and what they are together. */
  names: string[];
  list: string;
  labels: CompareLabels;
}

/** A technical drawing that turns into the floor it describes. A pen draws it layer by layer, then the line passes over it. */
export function Drawing({ floor, names, list, labels }: DrawingProps) {
  const scope = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const sheets = { wide: `${motionOk} and (orientation: landscape)`, tall: `${motionOk} and (orientation: portrait)` };
      gsap.matchMedia().add(sheets, (context) => {
        let current = true;
        fetch(files[context.conditions?.wide ? "wide" : "tall"])
          .then((file) => (file.ok ? file.text() : ""))
          .catch(() => "")
          .then((svg) => {
            // Once it is on screen, the finished drawing stays: nobody should see lines vanish.
            const [box, sheet] = [scope.current, paper.current];
            if (current && svg && box && sheet && box.getBoundingClientRect().top > window.innerHeight) context.add(() => draw(box, sheet, svg));
          });
        return () => {
          current = false;
          paper.current?.replaceChildren();
        };
      });
    },
    { scope },
  );

  const at = (i: number) => {
    const [wide, tall] = [corners.wide[i]!, corners.tall[i]!];
    return { "--wide-x": wide[0], "--wide-y": wide[1], "--wide-top": wide[2], "--tall-x": tall[0], "--tall-top": tall[2] } as React.CSSProperties;
  };

  return (
    <div ref={scope} className="relative">
      <Compare
        {...{ labels, start }}
        wait={pace.floor}
        className="h-[min(86svh,56rem)] [container-type:size] portrait:aspect-4/5 portrait:h-auto portrait:max-h-[86svh] portrait:w-full"
        before={
          <div className="sheet rtl:-scale-x-100">
            <picture>
              <source media="(orientation: landscape)" srcSet={files.wide} />
              {/* eslint-disable-next-line @next/next/no-img-element -- next/image has nothing to add to a drawing */}
              <img src={files.tall} alt="" loading="lazy" draggable={false} className="absolute inset-0 size-full" />
            </picture>
            <div ref={paper} className="absolute inset-0 *:size-full" />
          </div>
        }
        after={
          <div className="sheet">
            <Framed picture={floor} draggable={false} className="rtl:-scale-x-100" />
          </div>
        }
      >
        <div aria-hidden="true" className="sheet pointer-events-none lg:landscape:hidden">
          {names.map((name, i) => (
            <span
              key={name}
              data-name={i}
              style={at(i)}
              className="absolute start-[calc((var(--wide-x)+9)*1%)] top-[calc(var(--wide-top)*1%)] grid size-6 -translate-y-1/2 place-items-center rounded-full border border-soft/80 bg-jet/85 text-small leading-none font-medium tabular-nums portrait:start-[calc((var(--tall-x)+13)*1%)] portrait:top-[calc(var(--tall-top)*1%)]"
            >
              {i + 1}
            </span>
          ))}
        </div>
      </Compare>

      {/* On wide screens a line leads from each name to its layer. On others the numbers do. */}
      <ol aria-label={list} className="drawing-names">
        {names.map((name, i) => (
          <li key={name} data-name={i} style={at(i)}>
            <span aria-hidden="true" className="w-4 shrink-0 text-muted tabular-nums lg:landscape:hidden">
              {i + 1}
            </span>
            {name}
          </li>
        ))}
      </ol>
    </div>
  );
}

function draw(box: HTMLElement, sheet: HTMLElement, svg: string) {
  const finished = sheet.previousElementSibling;
  sheet.innerHTML = svg;
  const all = (mark: string, within: Element = sheet) => gsap.utils.toArray<SVGElement>(`[data-${mark}]`, within);
  const names = gsap.utils.toArray<HTMLElement>("[data-name]", box);
  gsap.set(finished, { visibility: "hidden" });
  // All lines of a path grow at the same speed. The gap is a little longer than the longest, so no end shows early.
  gsap.set(all("pen"), {
    strokeDasharray: (_, { dataset }: SVGElement) => `${dataset.pen} ${Number(dataset.pen) + 20}`,
    strokeDashoffset: (_, { dataset }: SVGElement) => Number(dataset.pen) + 10,
  });

  const timeline = gsap.timeline({
    defaults: { ease: "power2.inOut" },
    scrollTrigger: { trigger: box, start, once: true },
    // The file shows the same picture, and costs less to uncover.
    onComplete: () => {
      gsap.set(finished, { clearProps: "visibility" });
      sheet.replaceChildren();
    },
  });
  timeline.from(all("grid"), { opacity: 0, duration: 1.4, ease: "none" }, 0);
  all("layer").forEach((layer, i) => {
    const at = 0.15 + i * pace.next;
    const [marks, outlines] = [all("mark", layer), all("pen", layer).filter(({ dataset }) => dataset.mark === undefined)];
    timeline
      .to(outlines, { strokeDashoffset: 0, duration: 1.15, stagger: 0.07 }, at)
      .from(all("shade", layer), { opacity: 0, duration: 0.8, ease: "power1.inOut" }, at + 0.35)
      .from(names.filter(({ dataset }) => Number(dataset.name) === 3 - i), { autoAlpha: 0, duration: 0.8, ease: "none" }, at + 0.5);
    if (marks.length) timeline.to(marks, { strokeDashoffset: 0, duration: 0.8, stagger: 0.05 }, at + 0.5);
  });
  timeline.to("[data-measures] [data-pen]", { strokeDashoffset: 0, duration: 1.1, stagger: 0.15 }, 0.15 + 3 * pace.next);
}
