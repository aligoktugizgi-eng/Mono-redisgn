import Link from "next/link";
import { Reveal } from "@/components/motion/marks";
import { ArrowIcon } from "@/components/ui/icons";
import { expertiseLabels } from "@/content/expertise";
import { formatArea } from "@/lib/numbers";
import { search, noPicks } from "@/lib/project-search";
import { placeOf } from "@/lib/projects";
import { routes, type ExpertiseKey, type Locale } from "@/lib/routes";

const most = 5;

/** The largest projects in the references whose name records this work. */
export function RecordedProjects({ locale, system }: { locale: Locale; system: ExpertiseKey }) {
  const found = search({ ...noPicks, system, sort: "area" });
  if (!found.length) return null;
  // The list names some sites twice, once for each part of the work.
  const sites = found.filter(({ area, city }, i) => !found.slice(0, i).some((other) => other.area === area && other.city === city));
  const text = expertiseLabels[locale];
  const references = routes.references[locale];
  return (
    <Reveal>
      <h2 data-reveal="lines" className="mb-8 max-w-2xl text-h2 lg:mb-10">
        {text.projects}
      </h2>
      <ul data-reveal="each">
        {sites.slice(0, most).map((project) => (
          <li key={project.n} className="border-line last:border-b">
            <Link
              href={`${references}?project=${project.n}`}
              className="group/row grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 border-t border-line py-5 transition-colors hover:bg-jet-soft focus-visible:outline-offset-[-3px] lg:grid-cols-[1.6fr_1fr_8rem_1.25rem]"
            >
              <span className="text-[1.125rem] leading-snug font-medium lg:text-h3">{project.name}</span>
              <span className="text-small text-muted max-lg:order-last max-lg:col-span-2 lg:text-base">{placeOf(project)}</span>
              <span className="text-end tabular-nums">{project.area > 0 && formatArea(project.area, locale)}</span>
              <ArrowIcon className="self-center text-muted transition-[color,translate] duration-300 group-hover/row:translate-x-1 group-hover/row:text-soft max-lg:hidden rtl:group-hover/row:-translate-x-1" />
            </Link>
          </li>
        ))}
      </ul>
      {found.length > most && (
        <p data-reveal className="mt-6">
          <Link href={`${references}?work=${system}#list`} className="inline-flex min-h-11 items-center gap-3 font-medium">
            <span className="link-line">{text.allProjects}</span>
            <span className="text-muted tabular-nums">{found.length}</span>
          </Link>
        </p>
      )}
    </Reveal>
  );
}
