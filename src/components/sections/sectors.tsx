import Link from "next/link";
import { Reveal } from "@/components/motion/marks";
import { Section } from "@/components/ui/section";
import { sectors, sectorsTitle } from "@/content/sectors";
import { routes, type Locale } from "@/lib/routes";

/** All sectors as one wall of names. Those with projects of their own lead to them. */
export function Sectors({ locale }: { locale: Locale }) {
  return (
    <Section aria-labelledby="sectors" tone="soft">
      <Reveal>
        <h2 id="sectors" data-reveal="lines" className="max-w-2xl text-h2">
          {sectorsTitle[locale]}
        </h2>
        <ul data-reveal="each" className="group/wall mt-10 flex flex-wrap gap-x-[0.9em] gap-y-1 text-h3 text-muted lg:mt-14 lg:text-h2">
          {sectors.map(({ category, ...name }) => (
            <li key={name.en} className="transition-opacity duration-300 hover:opacity-100! group-has-[a:hover]/wall:opacity-35">
              {category ? (
                <Link href={`${routes.references[locale]}?kind=${category}#list`} className="inline-flex min-h-11 items-center text-soft link-line">
                  {name[locale]}
                </Link>
              ) : (
                <span className="inline-flex min-h-11 items-center">{name[locale]}</span>
              )}
            </li>
          ))}
        </ul>
      </Reveal>
    </Section>
  );
}
