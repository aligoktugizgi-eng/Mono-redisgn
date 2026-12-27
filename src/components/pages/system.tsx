import type { CSSProperties, ReactNode } from "react";
import { PageHero } from "@/components/layout/page-hero";
import { StoryStage } from "@/components/three/floor/story-stage";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/section";
import { dictionaries } from "@/lib/dictionary";
import { floorText, type SystemId } from "@/lib/floor-systems";
import type { Locale } from "@/lib/routes";

/** One stop of the film: a window's height of scrolling and more, with its text at rest in the middle of it. */
function Scene({ at, surface, children }: { at: number; surface?: ReactNode; children: ReactNode }) {
  return (
    <div data-scene className="h-[120svh]">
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
        <a href="#layers" data-glide className={buttonStyles({ variant: "secondary" })}>
          {floor.build}
        </a>
      }
    >
      {/* A link here ends where the first scene is at rest. */}
      <div id="layers" className="pointer-events-none scroll-mt-[calc(-10svh-var(--spacing-header)-1rem)]">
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
