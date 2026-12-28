import Link from "next/link";
import { PageHero } from "@/components/layout/page-hero";
import { Reveal } from "@/components/motion/marks";
import { FloorDrawing } from "@/components/sections/floor-drawing";
import { ButtonLink } from "@/components/ui/button";
import { ArrowIcon } from "@/components/ui/icons";
import { PartnerLogo } from "@/components/ui/partner-logo";
import { Photo } from "@/components/ui/photo";
import { PhotoCard } from "@/components/ui/photo-card";
import { Section } from "@/components/ui/section";
import { distributorsText } from "@/content/distributors";
import { dictionaries } from "@/lib/dictionary";
import { partners, partnerText } from "@/lib/partners";
import { expertisePhoto } from "@/lib/photos";
import { partnerIds, partnerPath, routes, type Locale, type PartnerId } from "@/lib/routes";

export function PartnerPage({ locale, id }: { locale: Locale; id: PartnerId }) {
  const { detail } = distributorsText[locale];
  const { name, category, short, body, products } = partnerText[locale][id];
  const { site, part, expertise } = partners[id];
  const text = dictionaries[locale];
  const at = partnerIds.indexOf(id);
  const neighbour = (step: number) => partnerIds[(at + step + partnerIds.length) % partnerIds.length]!;
  const [first, ...more] = body;

  return (
    <>
      <PageHero
        photo={`partners/${id}`}
        title={name}
        lead={short}
        actions={
          <>
            <ButtonLink href={`${routes.contact[locale]}?about=${id}`} size="lg" arrow>
              {detail.ask}
            </ButtonLink>
            {site && (
              <ButtonLink href={site} target="_blank" rel="noopener" variant="secondary" size="lg">
                {detail.site}
              </ButtonLink>
            )}
          </>
        }
      />

      <Section space="tight">
        <Reveal className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.6fr]">
          <div data-reveal className="flex flex-col gap-5 [--logo:12rem]">
            <PartnerLogo id={id} name={name} />
            <p className="text-muted">{category}</p>
          </div>
          <div>
            {first?.[0] && (
              <h2 data-reveal="lines" className="mb-5 text-h2">
                {first[0]}
              </h2>
            )}
            <p data-reveal className={first?.[0] ? "text-lead text-soft/85" : "text-h3 leading-snug text-soft"}>
              {first?.[1]}
            </p>
          </div>
        </Reveal>
      </Section>

      <Section aria-labelledby="products" tone="soft">
        <div className="grid gap-x-16 gap-y-14 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <div className="lg:sticky lg:top-28">
              <Reveal>
                <h2 id="products" data-reveal="lines" className="text-h2">
                  {products.title}
                </h2>
              </Reveal>
              <FloorDrawing part={part} names={detail.parts} className="mx-auto mt-14 max-w-md lg:mt-20" />
              <p className="mt-6 text-center text-small text-muted">
                {detail.where}: <span className="font-medium text-soft">{detail.parts[part]}</span>
              </p>
            </div>
          </div>
          <ul>
            {products.items.map(([title, about]) => (
              <li key={title}>
                <Reveal className="relative py-7 lg:py-8">
                  <div data-reveal="rule" className="absolute inset-x-0 top-0 h-px bg-line-strong" />
                  <h3 data-reveal className="text-h3">
                    {title}
                  </h3>
                  <p data-reveal className="mt-2.5 max-w-prose text-muted">
                    {about}
                  </p>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      {more.length > 0 && (
        <Section>
          <ul className="grid gap-y-12 lg:gap-y-16">
            {more.map(([title, about]) => (
              <li key={about}>
                <Reveal className="grid gap-x-16 gap-y-4 lg:grid-cols-[1fr_1.6fr]">
                  {title && (
                    <h2 data-reveal className="text-h3">
                      {title}
                    </h2>
                  )}
                  <p data-reveal className="text-muted lg:col-start-2 lg:text-lead">
                    {about}
                  </p>
                </Reveal>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section space={more.length ? "none" : "normal"} className="pb-section">
        <Reveal>
          <p data-reveal className="mb-5 text-muted">
            {detail.used}
          </p>
          <div data-reveal="picture" className="overflow-hidden rounded-cut">
            <PhotoCard href={routes[expertise][locale]} photo={expertisePhoto[expertise]} title={text.routes[expertise]} sizes="(min-width: 80rem) 80rem, 180vw" className="lg:min-h-[min(26rem,60svh)]">
              {text.expertise[expertise]}
            </PhotoCard>
          </div>
          <nav aria-label={detail.back} className="mt-[3px] slab joints grid-cols-2 rounded-cut">
            {([-1, 1] as const).map((step) => {
              const other = neighbour(step);
              return (
                <Link
                  key={step}
                  href={partnerPath(other, locale)}
                  data-turn={step < 0 ? "lift" : "lay"}
                  className="group/next relative isolate flex min-h-36 flex-col justify-between overflow-hidden bg-jet-soft p-5 focus-visible:outline-offset-[-4px] sm:p-7"
                >
                  <Photo name={`partners/${other}`} sizes="50vw" className="-z-10 opacity-25 transition-opacity duration-500 group-hover/next:opacity-60" />
                  <span className={step < 0 ? "flex items-center gap-3 text-small text-muted" : "flex items-center justify-end gap-3 text-small text-muted"}>
                    {step < 0 && <ArrowIcon className="rotate-180" />}
                    {step < 0 ? detail.previous : detail.next}
                    {step > 0 && <ArrowIcon />}
                  </span>
                  <span className={step < 0 ? "text-h3 font-[560]" : "text-end text-h3 font-[560]"}>{partnerText[locale][other].name}</span>
                </Link>
              );
            })}
          </nav>
          <p className="mt-8">
            <Link href={routes.distributors[locale]} className="inline-flex min-h-11 items-center font-medium link-line">
              {detail.back}
            </Link>
          </p>
        </Reveal>
      </Section>
    </>
  );
}
