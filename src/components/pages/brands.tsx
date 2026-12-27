import { PageHero } from "@/components/layout/page-hero";
import { BrandPanels } from "@/components/sections/brand-panels";
import { PartnerWall } from "@/components/sections/partner-wall";
import { Section } from "@/components/ui/section";
import { brands, brandsText } from "@/content/brands";
import { dictionaries } from "@/lib/dictionary";
import { routes, type Locale } from "@/lib/routes";

export function BrandsPage({ locale }: { locale: Locale }) {
  const { title, lead, visit, related } = brandsText[locale];
  const names = dictionaries[locale].routes;
  return (
    <>
      <PageHero photo="fresh-concrete" title={title} lead={lead} />
      <Section space="tight" className="pt-0">
        <BrandPanels
          items={brands.map((brand) => ({
            name: brand.name,
            logo: brand.logo,
            photo: brand.photo,
            ...brand.text[locale],
            visit: { href: brand.href, label: visit },
            related: { href: routes[brand.related][locale], label: related, page: names[brand.related] },
          }))}
        />
      </Section>
      <PartnerWall locale={locale} />
    </>
  );
}
