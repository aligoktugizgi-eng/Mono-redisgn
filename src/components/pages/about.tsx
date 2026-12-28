import { PageHero } from "@/components/layout/page-hero";
import { Reveal } from "@/components/motion/marks";
import { PhotoBand } from "@/components/sections/photo-band";
import { Rows } from "@/components/sections/rows";
import { Sectors } from "@/components/sections/sectors";
import { Statement } from "@/components/three/marking/statement";
import { ButtonLink } from "@/components/ui/button";
import { Figure } from "@/components/ui/card";
import { Photo } from "@/components/ui/photo";
import { Section } from "@/components/ui/section";
import { about } from "@/content/about";
import { brands } from "@/content/brands";
import { dictionaries } from "@/lib/dictionary";
import { routes, type Locale } from "@/lib/routes";

export function AboutPage({ locale }: { locale: Locale }) {
  const { figures } = dictionaries[locale];
  const { title, lead, approach, standard, discipline, values, family } = about[locale];
  return (
    <>
      <PageHero photo="dark-floor" title={title} lead={lead} />

      <Section space="tight">
        <Reveal>
          <dl className="grid gap-8 sm:grid-cols-3">
            {figures.map((figure) => (
              <Figure key={figure.label} data-reveal {...figure} />
            ))}
          </dl>
        </Reveal>
      </Section>

      <Section aria-labelledby="approach" className="relative isolate">
        <Statement>
          <h2 id="approach" data-words className="max-w-5xl text-h1">
            {approach.title}
          </h2>
        </Statement>
        <div className="mt-12 grid gap-x-16 gap-y-12 lg:mt-20 lg:grid-cols-[1fr_1.15fr]">
          <Reveal className="relative min-h-80 lg:min-h-[min(28rem,62svh)]">
            <div data-reveal="picture" className="absolute inset-0 overflow-hidden rounded-cut">
              <Photo name="card-concrete" sizes="(min-width: 64rem) 40vw, 100vw" />
            </div>
          </Reveal>
          <div>
            <Reveal>
              <p data-reveal className="text-lead text-soft/85">
                {approach.text}
              </p>
            </Reveal>
            <Reveal className="mt-10">
              <ul>
                {approach.pillars.map(([name, text]) => (
                  <li key={name} className="relative grid gap-x-8 gap-y-1 py-6 sm:grid-cols-[9rem_1fr]">
                    <div data-reveal="rule" className="absolute inset-x-0 top-0 h-px bg-line-strong" />
                    <h3 data-reveal className="text-h3 font-[560] [font-stretch:112%]">
                      {name}
                    </h3>
                    <p data-reveal className="text-muted">
                      {text}
                    </p>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </Section>

      <PhotoBand photo="power-trowels" title={standard[0]}>
        {standard[1]}
      </PhotoBand>

      <Section aria-labelledby="discipline">
        <Reveal className="mb-10 max-w-3xl lg:mb-14">
          <h2 id="discipline" data-reveal="lines" className="text-h2">
            {discipline.title}
          </h2>
          <p data-reveal className="mt-4 text-lead text-muted">
            {discipline.text}
          </p>
        </Reveal>
        <Rows items={discipline.items} />
      </Section>

      <Section aria-labelledby="values" tone="soft">
        <div className="grid gap-x-16 gap-y-14 lg:grid-cols-[1.1fr_1fr]">
          <Reveal>
            <h2 id="values" data-reveal="lines" className="text-lead text-muted">
              {values.title}
            </h2>
            <ul className="mt-4">
              {values.names.map((name) => (
                <li key={name} data-reveal="widen" className="text-display font-[560] [font-stretch:112%]">
                  {name}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal className="grid content-end gap-10">
            <p data-reveal className="text-lead text-soft/85">
              {values.text}
            </p>
            {[values.vision, values.mission].map(([name, text]) => (
              <div key={name} data-reveal>
                <h3 className="text-h3">{name}</h3>
                <p className="mt-2 text-muted">{text}</p>
              </div>
            ))}
          </Reveal>
        </div>
      </Section>

      <Sectors locale={locale} />

      <Section aria-labelledby="family">
        <Reveal className="grid items-end gap-x-16 gap-y-10 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <h2 id="family" data-reveal="lines" className="text-h2">
              {family.title}
            </h2>
            <p data-reveal className="mt-4 max-w-xl text-lead text-muted">
              {family.text}
            </p>
            <div data-reveal className="mt-8">
              <ButtonLink href={routes.brands[locale]} variant="secondary" arrow>
                {family.action}
              </ButtonLink>
            </div>
          </div>
          <ul dir="ltr" data-reveal="each" className="grid gap-x-8 text-h3 font-medium sm:grid-cols-2 rtl:text-right">
            {brands.map(({ name }) => (
              <li key={name} className="border-t border-line-strong py-5">
                {name}
              </li>
            ))}
          </ul>
        </Reveal>
      </Section>
    </>
  );
}
