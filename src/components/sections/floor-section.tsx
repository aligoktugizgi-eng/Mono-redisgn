import { Reveal } from "@/components/motion/reveal";
import { FloorViewer } from "@/components/three/floor/floor-viewer";
import { Section } from "@/components/ui/section";
import { floorText } from "@/lib/floor-layers";
import type { Locale } from "@/lib/routes";

export function FloorSection({ locale }: { locale: Locale }) {
  const text = floorText[locale];
  return (
    <Section
      id="floor-system"
      aria-labelledby="floor-system-title"
      space="tight"
      className="overflow-x-clip scroll-mt-0"
    >
      <FloorViewer text={text}>
        <Reveal>
          <h2 id="floor-system-title" className="text-h2">
            {text.title}
          </h2>
          <p className="mt-4 text-muted">{text.lead}</p>
        </Reveal>
      </FloorViewer>
    </Section>
  );
}
