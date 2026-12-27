import type { CSSProperties, ReactNode } from "react";
import { PageHero } from "@/components/layout/page-hero";
import { StoryStage } from "@/components/three/floor/story-stage";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/section";
import { dictionaries } from "@/lib/dictionary";
import { floorText, type SystemId } from "@/lib/floor-systems";
import type { Locale } from "@/lib/routes";

const idOf = (scene: number) => `layer-${scene}`;

/** One stop of the film: a window's height of scrolling and more, with its text at rest in the middle of it. */
function Scene({ at, surface, children }: { at: number; surface?: ReactNode; children: ReactNode }) {
  return (
    // A link here ends where the scene is at rest.
    <div data-scene id={idOf(at)} className="h-[120svh] scroll-mt-[calc(-10svh-var(--spacing-header)-1rem)]">
      <div className="sticky top-0 flex h-svh items-end lg:items-center">
        {surface}
        <Container className="pb-[max(2.5rem,7svh)] lg:pb-0">
          <div style={{ "--at": at } as CSSProperties} className="pointer-events-auto max-w-md scene-text lg:max-w-sm xl:max-w-md">
            {children}
          </div>
        </Container>
      </div>
    </div>
  );
}

/**
 * A levelling staff beside the film, with a graduation for every scene. The laser's mark on it shows how high
 * the floor has been built, and each graduation is a link to its scene.
 */
function Staff({ label, stops }: { label: string; stops: string[] }) {
  return (
    <div className="absolute inset-y-0 end-2 z-10 sm:end-4">
      <nav aria-label={label} className="sticky top-0 flex h-svh items-center">
        <ol className="relative flex flex-col-reverse before:absolute before:end-0 before:inset-y-[1.35rem] before:w-1.5 before:bg-[repeating-linear-gradient(to_top,var(--color-muted)_0_1px,transparent_1px_0.6875rem)] before:opacity-60">
          {/* The floor grows from the bottom of the staff up. */}
          {stops.map((name, i) => (
            <li key={name}>
              <a
                href={`#${idOf(i + 1)}`}
                data-glide
                className="group/stop pointer-events-auto relative flex size-11 items-center justify-end outline-offset-0 after:h-px after:w-3 after:bg-soft/80 after:transition-[width] after:duration-300 hover:after:w-5"
              >
                <span className="pointer-events-none absolute end-full rounded-cut bg-jet/80 px-3 py-1.5 text-small whitespace-nowrap opacity-0 transition-opacity duration-300 group-hover/stop:opacity-100 group-focus-visible/stop:opacity-100">
                  {name}
                </span>
              </a>
            </li>
          ))}
          <li aria-hidden="true" className="staff-mark absolute end-0 h-px w-9 bg-soft shadow-[0_0_14px_2px_rgb(233_234_236/0.5)]" />
        </ol>
      </nav>
    </div>
  );
}

/** A floor system's own page: it opens on the finished floor, then the floor is built up layer by layer. */
export function SystemPage({ locale, system }: { locale: Locale; system: SystemId }) {
  const floor = floorText[locale];
  const { tag, layers } = floor.systems[system];
  // Work starts at the bottom.
  const steps = [...layers].reverse();
  return (
    <PageHero
      picture={system}
      stage={<StoryStage system={system} />}
      title={dictionaries[locale].routes[system]}
      lead={tag}
      actions={
        <a href={`#${idOf(1)}`} data-glide className={buttonStyles({ variant: "secondary" })}>
          {floor.build}
        </a>
      }
    >
      <div className="pointer-events-none relative">
        <Staff label={floor.list} stops={[...steps.map(({ name }) => name), floor.title]} />
        <ol aria-label={floor.list}>
          {steps.map((layer, i) => (
            <li key={layer.name}>
              <Scene at={i + 1}>
                <h2 className="text-h2">{layer.name}</h2>
                <p className="mt-2 text-lead text-soft/85">{layer.role}</p>
                <p className="mt-4 text-muted">{layer.text}</p>
              </Scene>
            </li>
          ))}
        </ol>
        <Scene
          at={steps.length + 1}
          surface={
            // The film shows this and connects it, once it is live.
            <div
              hidden
              data-film-surface
              role="group"
              aria-label={floor.viewer}
              tabIndex={0}
              className="peer pointer-events-auto absolute inset-0 cursor-grab touch-pan-y select-none focus-visible:outline-offset-[-6px] active:cursor-grabbing"
            />
          }
        >
          <h2 className="text-h2">{floor.title}</h2>
          <p className="mt-4 text-muted">{floor.scale}</p>
          <p className="mt-6 hidden text-small text-soft/85 transition-opacity duration-500 group-has-[[data-film-surface]:not([hidden])]/page:block group-has-[[data-touched]]/page:opacity-0">
            {floor.hint}
          </p>
        </Scene>
      </div>
    </PageHero>
  );
}
