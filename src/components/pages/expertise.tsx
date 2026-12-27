import { PageHero } from "@/components/layout/page-hero";
import { Reveal } from "@/components/motion/marks";
import { StoryStage } from "@/components/three/floor/story-stage";
import { SystemLink } from "@/components/three/floor/system-link";
import { buttonStyles } from "@/components/ui/button";
import { LinkCard, Slab } from "@/components/ui/card";
import { Name } from "@/components/ui/name";
import { Section } from "@/components/ui/section";
import { dictionaries } from "@/lib/dictionary";
import { floorText, systemIds } from "@/lib/floor-systems";
import { expertiseNav, routes, type Locale } from "@/lib/routes";
import { Scene, Staff } from "./film-scenes";

const others = expertiseNav.filter((key) => !systemIds.some((id) => id === key));

/** All services. In one film, one floor turns into each of the four systems, and every scene rests on the picture that system's own page opens with. */
export function ExpertisePage({ locale }: { locale: Locale }) {
  const text = dictionaries[locale];
  const floor = floorText[locale];
  return (
    <>
      <PageHero
        picture="range"
        stage={<StoryStage name="range" />}
        title={text.routes.expertise}
        lead={text.range.lead}
        actions={
          <a href={`#${systemIds[0]}`} data-glide className={buttonStyles({ variant: "secondary" })}>
            {floor.systemsLabel}
          </a>
        }
      >
        <div className="pointer-events-none relative">
          <Staff down label={floor.systemsLabel} stops={systemIds.map((id) => ({ id, name: text.routes[id] }))} />
          <ol aria-label={floor.systemsLabel}>
            {systemIds.map((id, i) => (
              <li key={id}>
                {/* From the second on, one floor has to go before the next is laid. */}
                <Scene id={id} at={i + 1} length={i ? 180 : 120}>
                  <h2 className="text-h2">
                    <Name>{text.routes[id]}</Name>
                  </h2>
                  <p className="mt-2 text-lead text-soft/85">{floor.systems[id].tag}</p>
                  <p className="mt-4 text-muted">{text.expertise[id]}</p>
                  <SystemLink system={id} href={routes[id][locale]} className="mt-8">
                    {floor.open}
                    <span className="sr-only">: {text.routes[id]}</span>
                  </SystemLink>
                </Scene>
              </li>
            ))}
          </ol>
        </div>
      </PageHero>
      <Section aria-labelledby="more">
        <Reveal>
          <h2 id="more" data-reveal="lines" className="mb-10 text-h2 lg:mb-14">
            {text.range.more}
          </h2>
          <Slab data-reveal className="md:grid-cols-3">
            {others.map((key) => (
              <LinkCard key={key} href={routes[key][locale]} title={text.routes[key]}>
                {text.expertise[key]}
              </LinkCard>
            ))}
          </Slab>
        </Reveal>
      </Section>
    </>
  );
}
