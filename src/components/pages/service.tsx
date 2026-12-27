import { PageHero } from "@/components/layout/page-hero";
import { UpkeepStage } from "@/components/three/hero/upkeep-stage";
import { ButtonLink } from "@/components/ui/button";
import { dictionaries } from "@/lib/dictionary";
import { routes, type Locale, type Service } from "@/lib/routes";
import { ExpertiseDetails } from "./expertise-details";

/** Work on a floor that is already there. The film above the text shows what it does. */
export function ServicePage({ locale, service }: { locale: Locale; service: Service }) {
  const text = dictionaries[locale];
  return (
    <>
      <PageHero
        picture={service}
        stage={<UpkeepStage service={service} />}
        title={text.routes[service]}
        lead={text.expertise[service]}
        actions={
          <>
            <ButtonLink href={`${routes.contact[locale]}?about=${service}`} arrow>
              {text.cta.action}
            </ButtonLink>
            <ButtonLink href={routes.expertise[locale]} variant="secondary">
              {text.nav.all}
            </ButtonLink>
          </>
        }
      />
      <ExpertiseDetails locale={locale} id={service} />
    </>
  );
}
