import { Reveal } from "@/components/motion/marks";
import { ButtonLink } from "@/components/ui/button";
import { Facts } from "@/components/ui/facts";
import { PhotoCard } from "@/components/ui/photo-card";
import { Section } from "@/components/ui/section";
import { homeText } from "@/content/home";
import { featured } from "@/content/references";
import { formatArea } from "@/lib/numbers";
import { placeOf, projects } from "@/lib/projects";
import { routes, type Locale } from "@/lib/routes";

/** The pictured projects that the list of references holds, each leading to its details there. */
export function ProjectStrip({ locale }: { locale: Locale }) {
  const { title, text, action } = homeText[locale].references;
  const shown = featured.flatMap(({ photo, name, entries }) => {
    const project = projects.find(({ n }) => n === entries[0]);
    return project ? [{ photo, name: name[locale], project, whole: entries.length === 1 }] : [];
  });
  return (
    <Section aria-labelledby="projects">
      <Reveal>
        <div className="mb-10 flex flex-wrap items-end justify-between gap-x-12 gap-y-7 lg:mb-14">
          <div className="max-w-2xl">
            <h2 id="projects" data-reveal="lines" className="text-h2">
              {title}
            </h2>
            <p data-reveal className="mt-4 text-lead text-muted">
              {text}
            </p>
          </div>
          <div data-reveal>
            <ButtonLink href={routes.references[locale]} variant="secondary" size="lg" arrow>
              {action}
            </ButtonLink>
          </div>
        </div>
        <ul className="slab joints rounded-cut md:grid-cols-12 md:*:nth-[4n+1]:col-span-7 md:*:nth-[4n+2]:col-span-5 md:*:nth-[4n+3]:col-span-5 md:*:nth-[4n+4]:col-span-7">
          {shown.map(({ photo, name, project, whole }) => (
            <li key={photo} data-reveal="picture" className="grid">
              <PhotoCard href={`${routes.references[locale]}?project=${project.n}`} photo={photo} title={name} sizes="(min-width: 48rem) max(60vw, 50rem), 160vw" className="lg:min-h-[min(28rem,62svh)]">
                <Facts items={[placeOf(project), whole && project.area > 0 && formatArea(project.area, locale)]} />
              </PhotoCard>
            </li>
          ))}
        </ul>
      </Reveal>
    </Section>
  );
}
