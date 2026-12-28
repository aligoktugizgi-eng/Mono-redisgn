import Link from "next/link";
import { Reveal } from "@/components/motion/marks";
import { Cutaway } from "@/components/three/cutaway/cutaway";
import { ArrowIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { Container } from "@/components/ui/section";
import { homeText } from "@/content/home";
import { routes, type Locale } from "@/lib/routes";

/** Four kinds of site, each a storey of one building that is cut open, see Cutaway. */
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
      <Cutaway>
        <ul>
          {items.map(({ field, title: name, text, photo, category }) => (
            <li key={photo} data-storey={photo}>
              <Slab />
              <div data-still>
                <Photo name={photo} sizes="(orientation: portrait) 200vw, 100vw" />
                <div className="absolute inset-0 bg-linear-to-t from-jet/85 via-jet/20 via-50% to-transparent" />
              </div>
              <Container className="pb-[max(5rem,12svh)] lg:pb-20">
                <Reveal className="grid gap-x-16 gap-y-5 lg:grid-cols-[1.3fr_1fr] lg:items-end">
                  <div>
                    <p data-reveal className="mb-2 text-lead text-soft/75">
                      {field}
                    </p>
                    <h3 data-reveal="lines" className="text-h1">
                      {name}
                    </h3>
                  </div>
                  <div>
                    <p data-reveal className="max-w-md text-lead text-soft/85">
                      {text}
                    </p>
                    <Link data-reveal href={`${routes.references[locale]}?kind=${category}#list`} className="mt-3 inline-flex min-h-11 items-center gap-3 font-medium">
                      <span className="link-line">{projects}</span>
                      <span className="sr-only">: {field}</span>
                      <ArrowIcon className="text-muted" />
                    </Link>
                  </div>
                </Reveal>
              </Container>
            </li>
          ))}
        </ul>
        <Slab />
      </Cutaway>
    </section>
  );
}

/** The sawn edge of a floor, from assets/cutaway/cut.py. */
function Slab() {
  return (
    <div data-slab aria-hidden="true">
      <img src="/textures/slab-cut-sm.webp" srcSet="/textures/slab-cut-sm.webp 1536w, /textures/slab-cut.webp 3072w" sizes="100vw" alt="" loading="lazy" decoding="async" width={1536} height={160} />
    </div>
  );
}
