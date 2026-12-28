import { CompanyData } from "@/components/layout/company-data";
import { PageHero } from "@/components/layout/page-hero";
import { Reveal } from "@/components/motion/marks";
import { Areas } from "@/components/sections/areas";
import { BenchSection } from "@/components/sections/bench-section";
import { FloorSection } from "@/components/sections/floor-section";
import { PartnerWall } from "@/components/sections/partner-wall";
import { ProjectStrip } from "@/components/sections/project-strip";
import { HeroStage } from "@/components/three/hero/hero-stage";
import { Statement } from "@/components/three/marking/statement";
import { ButtonLink } from "@/components/ui/button";
import { Figure } from "@/components/ui/card";
import { Section } from "@/components/ui/section";
import { homeText } from "@/content/home";
import { dictionaries } from "@/lib/dictionary";
import { routes, type Locale } from "@/lib/routes";

export function HomePage({ locale }: { locale: Locale }) {
  const text = dictionaries[locale];
  const { engineering } = homeText[locale];
  return (
    <>
      <CompanyData />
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
      <BenchSection locale={locale} />
      <Section space="tight">
        <Reveal>
          <dl className="grid gap-8 sm:grid-cols-3">
            {text.figures.map((figure) => (
              <Figure key={figure.label} data-reveal {...figure} />
            ))}
          </dl>
        </Reveal>
      </Section>
      <Section aria-labelledby="engineering" className="relative isolate">
        <Statement>
          <h2 id="engineering" data-words className="max-w-6xl text-h1">
            {engineering.title}
          </h2>
        </Statement>
        <Reveal className="mt-10 lg:mt-14">
          <p data-reveal className="max-w-2xl text-lead text-muted">
            {engineering.text}
          </p>
        </Reveal>
      </Section>
      <Areas locale={locale} />
      <ProjectStrip locale={locale} />
      <PartnerWall locale={locale} />
    </>
  );
}
