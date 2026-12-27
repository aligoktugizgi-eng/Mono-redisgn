import { PageHero } from "@/components/layout/page-hero";
import { CoverStage } from "@/components/three/floor/cover-stage";
import { ButtonLink } from "@/components/ui/button";
import { dictionaries } from "@/lib/dictionary";
import { systemIds } from "@/lib/floor-systems";
import { routes, type Locale, type RouteKey } from "@/lib/routes";

/** Stand-in for pages that have a menu entry but are not built yet. Not indexed. */
export function StubPage({ locale, routeKey }: { locale: Locale; routeKey: RouteKey }) {
  const text = dictionaries[locale];
  const system = systemIds.find((id) => id === routeKey);
  return (
    <PageHero
      picture={system}
      stage={system && <CoverStage system={system} />}
      title={text.routes[routeKey]}
      lead={text.stub.note}
      actions={
        <ButtonLink href={routes.home[locale]} variant="secondary">
          {text.stub.back}
        </ButtonLink>
      }
    />
  );
}
