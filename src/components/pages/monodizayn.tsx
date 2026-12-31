import { PageHero } from "@/components/layout/page-hero";
import { Reveal } from "@/components/motion/marks";
import { Drawing } from "@/components/sections/drawing";
import { Showcase } from "@/components/sections/showcase";
import { Steps } from "@/components/sections/steps";
import { Statement } from "@/components/three/marking/statement";
import { ButtonLink } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";
import { PhotoCard } from "@/components/ui/photo-card";
import { Container, Section } from "@/components/ui/section";
import { monodizayn } from "@/content/monodizayn";
import { dictionaries } from "@/lib/dictionary";
import { floorText } from "@/lib/floor-systems";
import { apartPicture } from "@/lib/opening-picture";
import { expertisePhoto } from "@/lib/photos";
import { routes, type Locale } from "@/lib/routes";

const decisionPhotos = ["power-trowels", "renewed-hall", "narrow-aisle", "schmidt-hammer"];

export function MonoDizaynPage({ locale }: { locale: Locale }) {
  const { title, lead, start, drawing, process, analysis, decisions, next } = monodizayn[locale];
  const floors = floorText[locale];
  const names = dictionaries[locale].routes;
  return (
    <>
      <PageHero
        photo="instruments"
        title={title}
        lead={lead}
        actions={
          <ButtonLink href="#drawing" size="lg" arrow data-glide>
            {start}
          </ButtonLink>
        }
      />

      <section id="drawing" aria-labelledby="drawing-title" className="pt-section">
        <Container className="pb-8 lg:pb-6">
          <Reveal className="grid gap-x-16 gap-y-5 lg:grid-cols-[1.2fr_1fr] lg:items-end">
            <h2 id="drawing-title" data-reveal="lines" className="max-w-2xl text-h2">
              {drawing.title}
            </h2>
            <p data-reveal className="max-w-prose text-muted">
              {drawing.text}
            </p>
          </Reveal>
        </Container>
        <Drawing floor={apartPicture()} names={floors.systems.coating.layers.map(({ name }) => name)} list={floors.list} labels={drawing} />
      </section>

      <Section aria-labelledby="process-title">
        <Reveal className="mb-10 max-w-3xl lg:mb-14">
          <h2 id="process-title" data-reveal="lines" className="text-h2">
            {process.title}
          </h2>
          <p data-reveal className="mt-4 text-lead text-muted">
            {process.text}
          </p>
        </Reveal>
        <Steps items={process.steps} photos={["card-measuring", "moisture-meter", "xcoat-half", "laser-screed", "straightedge"]} />
      </Section>

      <Section aria-labelledby="analysis" tone="soft" className="relative isolate">
        <Statement finish="levelled">
          <h2 id="analysis" data-words className="max-w-5xl text-h1">
            {analysis.title}
          </h2>
        </Statement>
        <div className="mt-12 grid gap-x-16 gap-y-12 lg:mt-20 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <Reveal>
              <p data-reveal className="max-w-2xl text-lead text-soft/85">
                {analysis.text}
              </p>
            </Reveal>
            <Reveal className="mt-10">
              <dl className="grid gap-x-10 sm:grid-cols-2">
                {analysis.points.map(([name, text]) => (
                  <div key={name} className="relative py-6">
                    <dt className="text-h3 font-[560] [font-stretch:112%]">
                      <span data-reveal="rule" className="absolute inset-x-0 top-0 h-px bg-line-strong" />
                      <span data-reveal className="block">
                        {name}
                      </span>
                    </dt>
                    <dd data-reveal className="mt-2 text-muted">
                      {text}
                    </dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
          <Reveal className="relative min-h-96">
            <div data-reveal="picture" className="absolute inset-0 overflow-hidden rounded-cut">
              <Photo name="card-measuring" sizes="(min-width: 64rem) 40vw, 100vw" />
            </div>
          </Reveal>
        </div>
      </Section>

      <Section aria-labelledby="decisions">
        <Reveal className="mb-10 max-w-3xl lg:mb-14">
          <h2 id="decisions" data-reveal="lines" className="text-h2">
            {decisions.title}
          </h2>
          <p data-reveal className="mt-4 text-lead text-muted">
            {decisions.text}
          </p>
        </Reveal>
        <p className="mb-5 font-medium">{decisions.label}</p>
        <Showcase
          items={decisions.items.map(([name, text, keys], i) => ({
            title: name,
            text,
            photo: decisionPhotos[i]!,
            links: keys.map((key) => ({ href: routes[key][locale], label: names[key] })),
          }))}
        />
      </Section>

      <Section aria-labelledby="next" space="none" className="pb-section">
        <Reveal>
          <h2 id="next" data-reveal="lines" className="mb-10 text-h2 lg:mb-14">
            {next.title}
          </h2>
          <ul className="slab joints rounded-cut md:grid-cols-3">
            {next.items.map(([key, text]) => (
              <li key={key} data-reveal="picture" className="grid">
                <PhotoCard href={routes[key][locale]} photo={expertisePhoto[key]} title={names[key]} sizes="(min-width: 48rem) max(45vw, 50rem), 150vw" className="lg:min-h-[min(28rem,62svh)]">
                  {text}
                </PhotoCard>
              </li>
            ))}
          </ul>
        </Reveal>
      </Section>
    </>
  );
}
