import { getImageProps } from "next/image";
import type { ReactNode } from "react";
import { Drift } from "@/components/motion/marks";
import { Container } from "@/components/ui/section";

interface PageHeroProps {
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  /** Live layer drawn over the still picture, under the text. */
  stage?: ReactNode;
  /** "full" for the home page, "page" for inner pages. */
  size?: "full" | "page";
}

/** Opening picture: a polished floor in a narrow aisle. Framed separately for upright and wide screens. */
function AislePicture() {
  const common = { alt: "", sizes: "100vw", priority: true, quality: 75 };
  const { props: wide } = getImageProps({ ...common, src: "/images/aisle-wide.webp", width: 1920, height: 1080 });
  const { props: tall } = getImageProps({ ...common, src: "/images/aisle-tall.webp", width: 960, height: 1440 });
  return (
    <picture>
      <source media="(orientation: landscape)" srcSet={wide.srcSet ?? wide.src} sizes="100vw" />
      <img
        {...tall}
        alt=""
        className="absolute inset-0 size-full object-cover object-[50%_40%] landscape:object-[50%_45%] rtl:landscape:-scale-x-100"
      />
    </picture>
  );
}

export function PageHero({ title, lead, actions, stage, size = "page" }: PageHeroProps) {
  const full = size === "full";
  return (
    <section
      className={`relative isolate flex overflow-hidden ${
        full ? "min-h-[min(100svh,60rem)]" : "min-h-[min(74svh,42rem)]"
      } items-end lg:items-center`}
    >
      <div className="absolute inset-0 -z-10">
        <Drift by={14} className="absolute inset-0">
          <AislePicture />
          {stage}
        </Drift>
        {/* Keeps the navigation and text readable over the picture. */}
        <div className="absolute inset-0 bg-linear-to-t from-jet from-15% via-jet/70 via-48% to-transparent to-72% lg:bg-linear-to-r lg:from-jet/95 lg:from-15% lg:via-jet/70 lg:via-42% lg:to-transparent lg:to-80% rtl:lg:bg-linear-to-l" />
        <div className="absolute inset-x-0 top-0 h-24 bg-linear-to-b from-jet/70 lg:h-32 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-jet to-transparent" />
      </div>
      <Container className={full ? "pt-40 pb-14 lg:pb-20" : "pt-36 pb-12 lg:pb-16"}>
        <Drift by={-34} to={0} className="max-w-2xl">
          <h1 className={`animate-focus ${full ? "text-display" : "text-h1"}`}>{title}</h1>
          {lead && <p className="mt-6 max-w-xl animate-focus text-lead text-soft/85 [animation-delay:140ms]">{lead}</p>}
          {actions && (
            <div className="mt-9 flex animate-focus flex-col gap-3 [animation-delay:260ms] sm:flex-row sm:flex-wrap">{actions}</div>
          )}
        </Drift>
      </Container>
    </section>
  );
}
