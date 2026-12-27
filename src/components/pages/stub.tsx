import { PageHero } from "@/components/layout/page-hero";
import { ButtonLink } from "@/components/ui/button";
import { dictionaries } from "@/lib/dictionary";
import { systemIds } from "@/lib/floor-systems";
import { routes, services, type Locale, type RouteKey } from "@/lib/routes";
import { ContactPage } from "./contact";
import { ExpertisePage } from "./expertise";
import { ServicePage } from "./service";
import { SystemPage } from "./system";

/** Pages below the home page. Those that are not built yet get a stand-in. None of them is indexed so far. */
export function StubPage({ locale, routeKey }: { locale: Locale; routeKey: RouteKey }) {
  const text = dictionaries[locale];
  const system = systemIds.find((id) => id === routeKey);
  if (system) return <SystemPage locale={locale} system={system} />;
  const service = services.find((id) => id === routeKey);
  if (service) return <ServicePage locale={locale} service={service} />;
  if (routeKey === "expertise") return <ExpertisePage locale={locale} />;
  if (routeKey === "contact") return <ContactPage locale={locale} />;
  return (
    <PageHero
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
