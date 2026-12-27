import clsx from "clsx";
import type { CSSProperties, ReactNode } from "react";
import { Container } from "@/components/ui/section";

interface SceneProps {
  id: string;
  /** Its place in the film, counted from 1. */
  at: number;
  /** How far the page scrolls for it, in hundredths of the window. What happens on the way here takes that long. */
  length?: number;
  /** Lies under the text. */
  surface?: ReactNode;
  children: ReactNode;
}

/** One stop of a film: more than a window's height of scrolling, with its text at rest in the middle of it. */
export function Scene({ id, at, length = 120, surface, children }: SceneProps) {
  return (
    <div
      data-scene
      id={id}
      style={{ "--length": `${length}svh`, "--at": at } as CSSProperties}
      // A link here ends where the scene is at rest.
      className="h-(--length) scroll-mt-[calc((100svh-var(--length))/2-var(--spacing-header)-1rem)]"
    >
      <div className="sticky top-0 flex h-svh items-end lg:items-center">
        {surface}
        <Container className="pb-[max(2.5rem,7svh)] lg:pb-0">
          <div className="pointer-events-auto max-w-md scene-text lg:max-w-sm xl:max-w-md">{children}</div>
        </Container>
      </div>
    </div>
  );
}

interface StaffProps {
  label: string;
  /** A graduation for every scene, each a link to it. */
  stops: { id: string; name: string }[];
  /** From the top down. A floor that is being built grows from the bottom of the staff up. */
  down?: boolean;
}

/** A levelling staff beside a film. The laser's mark on it shows how far the film has come. */
export function Staff({ label, stops, down }: StaffProps) {
  return (
    <div className="absolute inset-y-0 end-2 z-10 sm:end-4">
      <nav aria-label={label} className="sticky top-0 flex h-svh items-center">
        <ol
          style={{ "--stops": stops.length } as CSSProperties}
          className={clsx(
            "relative flex before:absolute before:end-0 before:inset-y-[1.35rem] before:w-1.5 before:bg-[repeating-linear-gradient(to_top,var(--color-muted)_0_1px,transparent_1px_0.6875rem)] before:opacity-60",
            down ? "flex-col" : "flex-col-reverse",
          )}
        >
          {stops.map(({ id, name }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                data-glide
                className="group/stop pointer-events-auto relative flex size-11 items-center justify-end outline-offset-0 after:h-px after:w-3 after:bg-soft/80 after:transition-[width] after:duration-300 hover:after:w-5"
              >
                <span className="pointer-events-none absolute end-full rounded-cut bg-jet/80 px-3 py-1.5 text-small whitespace-nowrap opacity-0 transition-opacity duration-300 group-hover/stop:opacity-100 group-focus-visible/stop:opacity-100">
                  {name}
                </span>
              </a>
            </li>
          ))}
          <li
            aria-hidden="true"
            className={clsx(
              "staff-mark absolute end-0 h-px w-9 bg-soft shadow-[0_0_14px_2px_rgb(233_234_236/0.5)]",
              down ? "top-0 [--way:1]" : "bottom-0 [--way:-1]",
            )}
          />
        </ol>
      </nav>
    </div>
  );
}
