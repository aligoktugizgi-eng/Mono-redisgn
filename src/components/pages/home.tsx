import { PageHero } from "@/components/layout/page-hero";
import { Reveal } from "@/components/motion/marks";
import { FloorSection } from "@/components/sections/floor-section";
import { HeroStage } from "@/components/three/hero/hero-stage";
import { ButtonLink } from "@/components/ui/button";
import { Figure } from "@/components/ui/card";
import { Section } from "@/components/ui/section";
import { dictionaries } from "@/lib/dictionary";
import { routes, type Locale } from "@/lib/routes";

/** Hero, floor viewer and key figures. Further sections follow. */
export function HomePage({ locale }: { locale: Locale }) {
  const text = dictionaries[locale];
  return (
    <>
      <PageHero
        size="full"
        stage={<HeroStage />}
        title={text.hero.title}
        lead={text.hero.lead}
        actions={
          <>
            <ButtonLink href={routes.contact[locale]} size="lg" arrow>
              {text.hero.primary}
            </ButtonLink>
            <ButtonLink href={routes.expertise[locale]} size="lg" variant="secondary">
              {text.hero.secondary}
            </ButtonLink>
          </>
        }
      />
      <FloorSection locale={locale} />
      <Section space="tight">
        <Reveal>
          <dl className="grid gap-8 sm:grid-cols-3">
            {text.figures.map((figure) => (
              <Figure key={figure.label} data-reveal {...figure} />
            ))}
          </dl>
        </Reveal>
      </Section>
    </>
  );
}
