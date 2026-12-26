import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Container, DatumLine } from "@/components/ui/section";
import type { Dictionary } from "@/lib/dictionary";
import { expertiseNav, routes, type Locale, type RouteKey } from "@/lib/routes";
import { site } from "@/lib/site";
import { Logo } from "./logo";

const corporate: RouteKey[] = ["about", "monodizayn", "references", "distributors", "contact"];
const linkClass = "inline-flex min-h-11 items-center py-1.5 leading-snug text-muted transition-colors hover:text-soft lg:min-h-9";

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-3 font-medium [font-stretch:100%]">{title}</h3>
      {children}
    </div>
  );
}

export function Footer({ locale, text }: { locale: Locale; text: Dictionary }) {
  return (
    <footer>
      <section aria-labelledby="footer-cta" className="bg-navy-1 py-section-tight">
        <Container className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <h2 id="footer-cta" className="text-h2">
              {text.cta.title}
            </h2>
            <p className="mt-4 text-lead text-muted">{text.cta.lead}</p>
          </div>
          <ButtonLink href={routes.contact[locale]} size="lg" arrow className="max-sm:w-full">
            {text.cta.action}
          </ButtonLink>
        </Container>
      </section>

      <Container className="pt-section-tight pb-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[1.5fr_1fr_0.9fr_1.3fr] lg:gap-x-12">
          <div className="col-span-2 lg:col-span-1">
            <Logo className="text-[1.75rem]" />
            <p className="mt-5 max-w-sm text-muted">{text.footer.about}</p>
          </div>

          <Column title={text.routes.expertise}>
            <ul>
              {expertiseNav.map((key) => (
                <li key={key}>
                  <Link href={routes[key][locale]} className={linkClass}>
                    {text.routes[key]}
                  </Link>
                </li>
              ))}
            </ul>
          </Column>

          <Column title={text.footer.corporate}>
            <ul>
              {corporate.map((key) => (
                <li key={key}>
                  <Link href={routes[key][locale]} className={linkClass}>
                    {text.routes[key]}
                  </Link>
                </li>
              ))}
            </ul>
          </Column>

          <div className="col-span-2 sm:col-span-1">
            <Column title={text.routes.contact}>
              <a href={site.phone.href} dir="ltr" className="flex min-h-11 w-fit items-center text-h3 font-medium hover:text-ice">
                {site.phone.label}
              </a>
              <a href={site.email.href} className="flex min-h-11 w-fit items-center link-line">
                {site.email.label}
              </a>
              <address className="mt-3 text-muted not-italic">
                {text.footer.address.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </address>
              <a
                href={site.map}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center text-small link-line"
              >
                {text.footer.map}
              </a>
            </Column>
          </div>
        </div>

        <DatumLine className="mt-12" />

        <div className="mt-6 flex flex-col gap-x-10 gap-y-4 text-small text-muted lg:flex-row lg:items-center lg:justify-between">
          <p>© {new Date().getFullYear()} Monoblok</p>
          <nav aria-label={text.footer.brands}>
            <ul className="flex flex-wrap gap-x-7">
              {site.brands.map((brand) => (
                <li key={brand.name}>
                  <a
                    href={brand.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    dir="ltr"
                    className="inline-flex min-h-11 items-center transition-colors hover:text-soft"
                  >
                    {brand.name}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </Container>
    </footer>
  );
}
