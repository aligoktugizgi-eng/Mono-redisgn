import { PageHero } from "@/components/layout/page-hero";
import { Reveal } from "@/components/motion/marks";
import { Explorer } from "@/components/references/explorer";
import { Figure } from "@/components/ui/card";
import { Section } from "@/components/ui/section";
import { featured, referencesText } from "@/content/references";
import { dictionaries } from "@/lib/dictionary";
import { formatNumber } from "@/lib/numbers";
import { categories, categoryIds, projects, type Category } from "@/lib/projects";
import { expertiseNav, routes, type Locale } from "@/lib/routes";

export function ReferencesPage({ locale }: { locale: Locale }) {
  const text = referencesText[locale];
  const names = dictionaries[locale].routes;
  const ongoing = projects.filter((project) => project.ongoing).length;
  const figures = [
    [projects.length, text.figures.listed],
    [projects.length - ongoing, text.figures.completed],
    [ongoing, text.figures.ongoing],
  ] as const;
  return (
    <>
      <PageHero photo="istanbul-airport" title={text.title} lead={text.lead} />
      <Section space="none" className="pt-section-tight">
        <Reveal>
          <dl className="grid grid-cols-3 gap-6 sm:gap-8">
            {figures.map(([value, label]) => (
              <Figure key={label} data-reveal value={formatNumber(value, locale)} label={label} />
            ))}
          </dl>
        </Reveal>
      </Section>
      <Explorer
        locale={locale}
        text={text}
        kinds={Object.fromEntries(categoryIds.map((id) => [id, categories[id][locale]])) as Record<Category, string>}
        featured={featured.map(({ photo, name, entries }) => ({ photo, name: name[locale], entries }))}
        systems={Object.fromEntries(expertiseNav.map((key) => [key, { name: names[key], href: routes[key][locale] }]))}
        contact={routes.contact[locale]}
      />
    </>
  );
}
