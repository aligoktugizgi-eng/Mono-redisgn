import Link from "next/link";
import { Reveal } from "@/components/motion/marks";
import { ArrowIcon } from "@/components/ui/icons";
import { PartnerLogo } from "@/components/ui/partner-logo";
import { Section } from "@/components/ui/section";
import { homeText } from "@/content/home";
import { partnerText } from "@/lib/partners";
import { partnerIds, partnerPath, routes, type Locale } from "@/lib/routes";

/** The marks of all product lines, each leading to its page. */
export function PartnerWall({ locale }: { locale: Locale }) {
  const { title, action } = homeText[locale].partners;
  return (
    <Section aria-labelledby="partners">
      <Reveal>
        <h2 id="partners" data-reveal="lines" className="mb-10 text-h2 lg:mb-14">
          {title}
        </h2>
        <ul data-reveal="slab" className="slab grid-cols-2 overflow-hidden rounded-cut [--logo:7.5rem] md:grid-cols-5 md:[--logo:5.9rem] lg:[--logo:6.6rem] xl:grid-cols-7">
          {partnerIds.map((id) => (
            <li key={id}>
              <Link
                href={partnerPath(id, locale)}
                className="group/mark grid h-28 place-items-center bg-jet-soft transition-colors duration-300 hover:bg-navy-2 focus-visible:outline-offset-[-4px] lg:h-34"
              >
                <PartnerLogo id={id} name={partnerText[locale][id].name} className="opacity-65 transition-opacity duration-300 group-hover/mark:opacity-100 group-focus-visible/mark:opacity-100" />
              </Link>
            </li>
          ))}
          <li className="md:col-span-2 xl:col-span-1">
            <Link
              href={routes.distributors[locale]}
              className="group/all flex h-28 flex-col justify-between bg-jet-raised p-4 font-medium transition-colors duration-300 hover:bg-navy-2 focus-visible:outline-offset-[-4px] lg:h-34"
            >
              <ArrowIcon className="self-end text-muted transition-colors duration-300 group-hover/all:text-soft" />
              {action}
            </Link>
          </li>
        </ul>
      </Reveal>
    </Section>
  );
}
