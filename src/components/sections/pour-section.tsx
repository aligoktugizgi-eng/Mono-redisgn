import Link from "next/link";
import { PourStage } from "@/components/three/pour/pour-stage";
import { ArrowIcon } from "@/components/ui/icons";
import { Source } from "@/components/ui/picture";
import { Container } from "@/components/ui/section";
import { homeText } from "@/content/home";
import { dictionaries } from "@/lib/dictionary";
import { pourPicture } from "@/lib/opening-picture";
import { routes, type Locale } from "@/lib/routes";

const still = pourPicture();

/**
 * Bare concrete, and epoxy that runs in over it while the page is scrolled. The second half of the sentence, and what
 * belongs to it, comes with the coat.
 */
export function PourSection({ locale }: { locale: Locale }) {
  const { before, after } = homeText[locale].pour;
  const { routes: names, expertise } = dictionaries[locale];
  return (
    <PourStage
      labelledBy="pour"
      still={
        <picture>
          <Source image={still.wide} media="(orientation: landscape)" />
          <img {...still.tall} alt="" draggable={false} />
        </picture>
      }
    >
      <Container className="relative flex h-full flex-col pt-[max(calc(var(--spacing-header)+2rem),13svh)] pb-12">
        <h2 id="pour" className="max-w-4xl text-h1">
          <span className="block">{before}</span> <span className="pour-late block">{after}</span>
        </h2>
        <div className="pour-late [--late:0.17]">
          <p className="mt-5 max-w-md text-lead text-soft/85">{expertise.coating}</p>
          <Link href={routes.coating[locale]} className="group/link mt-6 inline-flex min-h-11 items-center gap-3 font-medium">
            <span className="link-line">{names.coating}</span>
            <ArrowIcon className="text-muted" />
          </Link>
        </div>
      </Container>
    </PourStage>
  );
}
