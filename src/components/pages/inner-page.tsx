import { services, systems, type InnerPage as Page, type Locale } from "@/lib/routes";
import { AboutPage } from "./about";
import { BrandsPage } from "./brands";
import { ContactPage } from "./contact";
import { DistributorsPage } from "./distributors";
import { ExpertisePage } from "./expertise";
import { MonoDizaynPage } from "./monodizayn";
import { PartnerPage } from "./partner";
import { ReferencesPage } from "./references";
import { ServicePage } from "./service";
import { SystemPage } from "./system";

/** Every page below the home page. */
export function InnerPage({ locale, page: { key, partner } }: { locale: Locale; page: Page }) {
  if (partner) return <PartnerPage locale={locale} id={partner} />;
  const system = systems.find((id) => id === key);
  if (system) return <SystemPage locale={locale} system={system} />;
  const service = services.find((id) => id === key);
  if (service) return <ServicePage locale={locale} service={service} />;
  switch (key) {
    case "about":
      return <AboutPage locale={locale} />;
    case "monodizayn":
      return <MonoDizaynPage locale={locale} />;
    case "references":
      return <ReferencesPage locale={locale} />;
    case "distributors":
      return <DistributorsPage locale={locale} />;
    case "brands":
      return <BrandsPage locale={locale} />;
    case "contact":
      return <ContactPage locale={locale} />;
    default:
      return <ExpertisePage locale={locale} />;
  }
}
