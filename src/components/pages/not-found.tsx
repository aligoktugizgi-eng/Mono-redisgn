import { PageHero } from "@/components/layout/page-hero";
import { ButtonLink } from "@/components/ui/button";
import { dictionaries } from "@/lib/dictionary";
import { routes, type Locale } from "@/lib/routes";

/** For an address that leads nowhere. The menu above it stays in the visitor's language. */
export function NotFoundPage({ locale }: { locale: Locale }) {
  const { notFound, routes: names } = dictionaries[locale];
  return (
    <PageHero
      title={notFound.title}
      lead={notFound.lead}
      actions={
        <>
          <ButtonLink href={routes.home[locale]} size="lg" arrow>
            {notFound.back}
          </ButtonLink>
          <ButtonLink href={routes.references[locale]} variant="secondary" size="lg">
            {names.references}
          </ButtonLink>
        </>
      }
    />
  );
}
