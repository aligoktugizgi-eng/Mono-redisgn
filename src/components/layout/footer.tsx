import Link from "next/link";
import type { ReactNode } from "react";
import { Reveal } from "@/components/motion/marks";
import { FinishedHall } from "@/components/three/closing/finished-hall";
import { Name } from "@/components/ui/name";
import { Sources } from "@/components/ui/picture";
import { Container, DatumLine } from "@/components/ui/section";
import { brands } from "@/content/brands";
import type { Dictionary } from "@/lib/dictionary";
import { closingPicture } from "@/lib/opening-picture";
import { expertiseNav, routes, type Locale, type RouteKey } from "@/lib/routes";
import { site } from "@/lib/site";
import { Logo } from "./logo";
import { MeetingLink } from "./meeting-link";

const corporate: RouteKey[] = ["home", "about", "monodizayn", "references", "distributors", "brands", "contact"];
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
  const hall = closingPicture();
  return (
    <footer>
      {/* On a wide screen the text stands before the dark wall on the left. On an upright one it comes first, and the hall lies below it. */}
      <section
        aria-labelledby="footer-cta"
        className="relative isolate overflow-clip pt-section-tight pb-[min(25rem,100vw)] lg:flex lg:min-h-[min(34rem,74svh)] lg:flex-col lg:justify-end lg:pb-section-tight"
      >
        <FinishedHall className="absolute inset-x-0 bottom-0 -z-10 h-[min(34rem,125vw)] lg:h-full rtl:-scale-x-100">
          <picture>
            <Sources picture={hall} media="(min-width: 48rem)" />
            <img {...hall.tall} alt="" />
          </picture>
        </FinishedHall>
        <Container>
          <Reveal className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <h2 id="footer-cta" data-reveal="lines" className="text-h2">
                {text.cta.title}
              </h2>
              <p data-reveal className="mt-4 text-lead text-muted">
                {text.cta.lead}
              </p>
            </div>
            <div data-reveal className="shrink-0 max-sm:w-full">
              <MeetingLink locale={locale}>{text.cta.action}</MeetingLink>
            </div>
          </Reveal>
        </Container>
      </section>

      <Container className="pt-section-tight pb-8">
        {/* On phones the columns fold into one when the reader has set larger text. */}
        <div className="grid gap-x-6 gap-y-10 max-sm:grid-cols-[repeat(auto-fit,minmax(min(7.75rem,100%),1fr))] sm:max-lg:grid-cols-2 lg:grid-cols-[1.5fr_1fr_0.9fr_1.3fr] lg:gap-x-12">
          <div className="col-span-full lg:col-span-1">
            <Logo />
            <p className="mt-5 max-w-sm text-muted">{text.footer.about}</p>
          </div>

          <Column title={text.routes.expertise}>
            <ul>
              {expertiseNav.map((key) => (
                <li key={key}>
                  <Link href={routes[key][locale]} className={linkClass}>
                    <span>
                      <Name>{text.routes[key]}</Name>
                    </span>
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

          <div className="max-sm:col-span-full">
            <Column title={text.routes.contact}>
              <a href={site.phone.href} dir="ltr" className="flex min-h-11 w-fit items-center text-h3 font-medium link-line decoration-transparent">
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

        <Reveal className="mt-12">
          <div data-reveal="rule">
            <DatumLine />
          </div>
        </Reveal>

        <div className="mt-6 flex flex-col gap-x-10 gap-y-4 text-small text-muted lg:flex-row lg:items-center lg:justify-between">
          <p>© {new Date().getFullYear()} Monoblok</p>
          <nav aria-label={text.footer.brands}>
            <ul className="flex flex-wrap gap-x-7">
              {brands.map((brand) => (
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
