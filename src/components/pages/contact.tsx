import { PageHero } from "@/components/layout/page-hero";
import { DockStage } from "@/components/three/hero/dock-stage";
import { ArrowIcon } from "@/components/ui/icons";
import { dictionaries } from "@/lib/dictionary";
import type { Locale } from "@/lib/routes";
import { site } from "@/lib/site";

const line = "flex min-h-13 w-fit items-center text-h3 sm:min-h-16 sm:text-h2";

/** Where the call to action at the foot of every other page leads. */
export function ContactPage({ locale }: { locale: Locale }) {
  const text = dictionaries[locale];
  return (
    <PageHero
      picture="dock"
      stage={<DockStage />}
      title={text.routes.contact}
      lead={text.cta.lead}
      actions={
        <address className="w-full not-italic">
          <a href={site.phone.href} dir="ltr" className={line}>
            <span className="link-line decoration-control">{site.phone.label}</span>
          </a>
          <a href={site.email.href} className={line}>
            <span className="link-line decoration-control">{site.email.label}</span>
          </a>
          <p className="mt-8 text-muted">
            {text.footer.address.map((part) => (
              <span key={part} className="block">
                {part}
              </span>
            ))}
          </p>
          <a
            href={site.map}
            target="_blank"
            rel="noopener noreferrer"
            className="group/link mt-2 inline-flex min-h-11 items-center gap-3 font-medium text-soft"
          >
            <span className="link-line">{text.footer.map}</span>
            <ArrowIcon className="shrink-0 text-muted transition-[translate,color] duration-300 group-hover/link:translate-x-1 group-hover/link:text-soft rtl:group-hover/link:-translate-x-1" />
          </a>
        </address>
      }
    />
  );
}
