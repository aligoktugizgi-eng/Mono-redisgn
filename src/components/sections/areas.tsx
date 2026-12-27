import Link from "next/link";
import { Lamp, Reveal } from "@/components/motion/marks";
import { ArrowIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { Container } from "@/components/ui/section";
import { homeText } from "@/content/home";
import { routes, type Locale } from "@/lib/routes";

/** Four kinds of site, each as wide as the window. They are laid over one another like the layers of a floor, see data-stack. */
export function Areas({ locale }: { locale: Locale }) {
  const { title, projects, items } = homeText[locale].areas;
  return (
    <section aria-labelledby="areas" className="bg-jet">
      <Container className="pt-section">
        <Reveal>
          <h2 id="areas" data-reveal="lines" className="mb-10 max-w-3xl text-h1 lg:mb-14">
            {title}
          </h2>
        </Reveal>
      </Container>
      <ul data-stack>
        {items.map(({ field, title: name, text, photo, category }) => (
          <li key={photo} className="sticky top-0 h-lvh overflow-hidden bg-jet motion-reduce:relative motion-reduce:h-[70svh]">
            <div data-slab className="relative isolate flex h-full origin-top items-end">
              <Photo name={photo} sizes="(orientation: portrait) 200vw, 100vw" className="-z-20" />
              <Lamp className="-z-15" />
              <div className="absolute inset-0 -z-10 bg-linear-to-t from-jet via-jet/45 via-42% to-jet/25" />
              <Container className="grid gap-x-16 gap-y-5 pb-[max(6rem,14svh)] lg:grid-cols-[1.3fr_1fr] lg:items-end lg:pb-24">
                <div>
                  <p className="mb-2 text-lead text-soft/75">{field}</p>
                  <h3 className="text-h1">{name}</h3>
                </div>
                <div>
                  <p className="max-w-md text-lead text-soft/85">{text}</p>
                  <Link href={`${routes.references[locale]}?kind=${category}#list`} className="mt-3 inline-flex min-h-11 items-center gap-3 font-medium">
                    <span className="link-line">{projects}</span>
                    <span className="sr-only">: {field}</span>
                    <ArrowIcon className="text-muted" />
                  </Link>
                </div>
              </Container>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
