import { CopyButton } from "@/components/contact/copy-button";
import { Enquiry } from "@/components/contact/enquiry";
import { CompanyData } from "@/components/layout/company-data";
import { PageHero } from "@/components/layout/page-hero";
import { Reveal } from "@/components/motion/marks";
import { DockStage } from "@/components/three/hero/dock-stage";
import { ButtonLink } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { contactText } from "@/content/contact";
import { dictionaries } from "@/lib/dictionary";
import { partnerText } from "@/lib/partners";
import { expertiseNav, partnerIds, type Locale } from "@/lib/routes";
import { site } from "@/lib/site";

/** The cut of the headings, for what is as large as they are. */
const large = "font-[560] [font-stretch:112%]";
const line = `flex min-h-13 w-fit items-center text-h3 sm:min-h-16 sm:text-h2 ${large}`;

/** Where the call to action at the foot of every other page leads. */
export function ContactPage({ locale }: { locale: Locale }) {
  const { routes, footer } = dictionaries[locale];
  const text = contactText[locale];
  const address = footer.address.join(", ");
  return (
    <>
      <CompanyData />
      <PageHero
        picture="dock"
        stage={<DockStage />}
        title={text.title}
        lead={text.lead}
        actions={
          <address className="w-full not-italic">
            <a href={site.phone.href} dir="ltr" className={line}>
              <span className="link-line decoration-control">{site.phone.label}</span>
            </a>
            <a href={site.email.href} className={line}>
              <span className="link-line decoration-control">{site.email.label}</span>
            </a>
          </address>
        }
      />

      <Section id="form" aria-label={text.form.title}>
        <Enquiry
          text={text}
          subjects={Object.fromEntries([
            ...expertiseNav.map((key) => [key, routes[key]]),
            ...partnerIds.map((id) => [id, partnerText[locale][id].name]),
          ])}
        />
      </Section>

      <Section aria-labelledby="place" tone="soft">
        <Reveal>
          <h2 id="place" data-reveal className="text-lead text-muted">
            {text.place.title}
          </h2>
          <address data-reveal="lines" className={`mt-4 text-h2 not-italic ${large}`}>
            {footer.address.map((part) => (
              <span key={part} className="block">
                {part}
              </span>
            ))}
          </address>
          <div data-reveal className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <ButtonLink href={site.map} target="_blank" rel="noopener noreferrer" size="lg" arrow>
              {text.place.map}
            </ButtonLink>
            <CopyButton value={address} label={text.place.copy} done={text.form.copied} failed={text.form.copyFailed} />
          </div>
        </Reveal>
      </Section>
    </>
  );
}
