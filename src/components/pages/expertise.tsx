import Link from "next/link";
import { PageHero } from "@/components/layout/page-hero";
import { Reveal } from "@/components/motion/marks";
import { Rows } from "@/components/sections/rows";
import { SupplyLine } from "@/components/sections/supply-line";
import { StoryStage } from "@/components/three/floor/story-stage";
import { SystemLink } from "@/components/three/floor/system-link";
import { ButtonLink, buttonStyles } from "@/components/ui/button";
import { ArrowIcon } from "@/components/ui/icons";
import { Name } from "@/components/ui/name";
import { PhotoCard } from "@/components/ui/photo-card";
import { Section } from "@/components/ui/section";
import { expertiseOverview } from "@/content/expertise";
import { dictionaries } from "@/lib/dictionary";
import { floorText, systemIds } from "@/lib/floor-systems";
import { partnerText } from "@/lib/partners";
import { expertisePhoto } from "@/lib/photos";
import { partnerPath, routes, services, type Locale } from "@/lib/routes";
import { Scene, Staff } from "./film-scenes";

/** All services. In one film, one floor turns into each of the four systems, and every scene rests on the picture that system's own page opens with. */
export function ExpertisePage({ locale }: { locale: Locale }) {
  const text = dictionaries[locale];
  const floor = floorText[locale];
  const { lead, concrete, guide } = expertiseOverview[locale];
  return (
    <>
      <PageHero
        picture="range"
        stage={<StoryStage name="range" />}
        title={text.routes.expertise}
        lead={lead}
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

      <Section id="services" aria-labelledby="more">
        <Reveal>
          <h2 id="more" data-reveal="lines" className="mb-10 text-h2 lg:mb-14">
            {text.rest}
          </h2>
          <ul className="slab joints rounded-cut md:grid-cols-3">
            {services.map((key) => (
              <li key={key} data-reveal="picture" className="grid">
                <PhotoCard href={routes[key][locale]} photo={expertisePhoto[key]} title={text.routes[key]} sizes="(min-width: 48rem) max(45vw, 57rem), 150vw" className="lg:min-h-[min(32rem,70svh)]">
                  {text.expertise[key]}
                </PhotoCard>
              </li>
            ))}
          </ul>
        </Reveal>
      </Section>

      <Section aria-labelledby="ways" tone="soft">
        <Reveal className="mb-10 max-w-3xl lg:mb-14">
          <h2 id="ways" data-reveal="lines" className="text-h2">
            {concrete.title}
          </h2>
          <p data-reveal className="mt-4 text-lead text-muted">
            {concrete.text}
          </p>
        </Reveal>
        <Rows
          items={concrete.items.map(([name, about]) => [name, about])}
          extra={(i) => {
            const to = concrete.items[i]![2];
            return (
              <Link href={to === "monodizayn" ? routes.monodizayn[locale] : partnerPath(to, locale)} className="mt-3 inline-flex min-h-11 items-center gap-3 text-base font-medium text-soft">
                <span className="link-line">{to === "monodizayn" ? text.routes.monodizayn : partnerText[locale][to].name}</span>
                <ArrowIcon className="text-muted" />
              </Link>
            );
          }}
        />
      </Section>

      <Section aria-labelledby="guide">
        <Reveal className="mb-14 max-w-3xl lg:mb-20">
          <h2 id="guide" data-reveal="lines" className="text-h2">
            {guide.title}
          </h2>
          <p data-reveal className="mt-4 text-lead text-muted">
            {guide.text}
          </p>
        </Reveal>
        <SupplyLine items={guide.items} />
        <Reveal className="mt-14">
          <div data-reveal>
            <ButtonLink href={routes.contact[locale]} size="lg" arrow>
              {guide.action}
            </ButtonLink>
          </div>
        </Reveal>
      </Section>
    </>
  );
}
