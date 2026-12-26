import { Reveal } from "@/components/motion/marks";
import { FloorViewer } from "@/components/three/floor/floor-viewer";
import { Section } from "@/components/ui/section";
import { dictionaries } from "@/lib/dictionary";
import { floorText, systemIds, type SystemId } from "@/lib/floor-systems";
import { routes, type Locale } from "@/lib/routes";

export function FloorSection({ locale }: { locale: Locale }) {
  const text = floorText[locale];
  const names = dictionaries[locale].routes;
  const systems = Object.fromEntries(
    systemIds.map((id) => [id, { name: names[id], href: routes[id][locale] }]),
  ) as Record<SystemId, { name: string; href: string }>;

  return (
    <Section id="floor-system" aria-labelledby="floor-system-title" className="overflow-x-clip">
      <Reveal className="mx-auto mb-10 max-w-4xl text-center lg:mb-14">
        <p data-reveal className="text-small font-medium text-muted">
          {text.eyebrow}
        </p>
        <h2 id="floor-system-title" data-reveal="lines" className="mt-3 text-h1">
          {text.title}
        </h2>
        <p data-reveal className="mx-auto mt-5 max-w-xl text-lead text-balance text-muted">
          {text.lead}
        </p>
      </Reveal>
      <FloorViewer text={text} systems={systems} />
    </Section>
  );
}
