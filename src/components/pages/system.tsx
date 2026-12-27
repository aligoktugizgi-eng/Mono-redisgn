import { PageHero } from "@/components/layout/page-hero";
import { StoryStage } from "@/components/three/floor/story-stage";
import { buttonStyles } from "@/components/ui/button";
import { dictionaries } from "@/lib/dictionary";
import { floorText, type SystemId } from "@/lib/floor-systems";
import type { Locale } from "@/lib/routes";
import { ExpertiseDetails } from "./expertise-details";
import { Scene, Staff } from "./film-scenes";

const idOf = (scene: number) => `layer-${scene}`;

/** A floor system's own page: it opens on the finished floor, then the floor is built up layer by layer. */
export function SystemPage({ locale, system }: { locale: Locale; system: SystemId }) {
  const floor = floorText[locale];
  const { tag, layers } = floor.systems[system];
  // Work starts at the bottom.
  const steps = [...layers].reverse();
  return (
    <>
      <PageHero
        picture={system}
        stage={<StoryStage name={system} />}
        title={dictionaries[locale].routes[system]}
        lead={tag}
        actions={
          <a href={`#${idOf(1)}`} data-glide className={buttonStyles({ variant: "secondary" })}>
            {floor.build}
          </a>
        }
      >
        <div className="pointer-events-none relative">
          <Staff label={floor.list} stops={[...steps.map(({ name }) => name), floor.title].map((name, i) => ({ id: idOf(i + 1), name }))} />
          <ol aria-label={floor.list}>
            {steps.map((layer, i) => (
              <li key={layer.name}>
                <Scene id={idOf(i + 1)} at={i + 1}>
                  <h2 className="text-h2">{layer.name}</h2>
                  <p className="mt-2 text-lead text-soft/85">{layer.role}</p>
                  <p className="mt-4 text-muted">{layer.text}</p>
                </Scene>
              </li>
            ))}
          </ol>
          <Scene
            id={idOf(steps.length + 1)}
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
      <ExpertiseDetails locale={locale} id={system} />
    </>
  );
}
