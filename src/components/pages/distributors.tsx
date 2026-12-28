import { PageHero } from "@/components/layout/page-hero";
import { Reveal } from "@/components/motion/marks";
import { Portfolio } from "@/components/sections/portfolio";
import { SupplyLine } from "@/components/sections/supply-line";
import { Statement } from "@/components/three/marking/statement";
import { Section } from "@/components/ui/section";
import { distributorsText } from "@/content/distributors";
import { partnerGroups, partners, partnerText } from "@/lib/partners";
import { partnerIds, partnerPath, type Locale } from "@/lib/routes";

export function DistributorsPage({ locale }: { locale: Locale }) {
  const { title, lead, portfolio, promise, supply } = distributorsText[locale];
  return (
    <>
      <PageHero photo="partners/rinol" title={title} lead={lead} />

      <Section aria-labelledby="portfolio" space="tight">
        <Reveal className="mb-8 max-w-3xl lg:mb-10">
          <h2 id="portfolio" data-reveal="lines" className="text-h2">
            {portfolio.title}
          </h2>
          <p data-reveal className="mt-4 text-lead text-muted">
            {portfolio.text}
          </p>
        </Reveal>
        <Portfolio
          label={portfolio.filter}
          groups={[{ id: "all", label: portfolio.all }, ...partnerGroups.map((id) => ({ id, label: portfolio.groups[id] }))]}
          items={partnerIds.map((id) => {
            const { name, category, short } = partnerText[locale][id];
            const { group, logo } = partners[id];
            return {
              id,
              name,
              category,
              short,
              group,
              href: partnerPath(id, locale),
              photo: `partners/${id}`,
              logo: { src: `/photos/logos/${id}.webp`, width: logo[0], height: logo[1] },
            };
          })}
        />
      </Section>

      <Section tone="soft" className="relative isolate">
        <p className="text-lead text-muted">{promise[0]}</p>
        <Statement finish="trowelled">
          <h2 data-words className="mt-4 max-w-5xl text-h1">
            {promise[1]}
          </h2>
        </Statement>
      </Section>

      <Section aria-labelledby="supply">
        <Reveal className="mb-14 max-w-3xl lg:mb-20">
          <h2 id="supply" data-reveal="lines" className="text-h2">
            {supply.title}
          </h2>
          <p data-reveal className="mt-4 text-lead text-muted">
            {supply.text}
          </p>
        </Reveal>
        <SupplyLine items={supply.points} />
      </Section>
    </>
  );
}
