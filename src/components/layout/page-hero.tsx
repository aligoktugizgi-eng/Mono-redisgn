import { getImageProps } from "next/image";
import type { ReactNode } from "react";
import { Container } from "@/components/ui/section";

interface PageHeroProps {
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  /** "full" for the home page, "page" for inner pages. */
  size?: "full" | "page";
}

/** Opening picture: a polished floor in a narrow aisle. Art-directed for phones and desktops. */
function AislePicture() {
  const common = { alt: "", sizes: "100vw", priority: true, quality: 75 };
  const { props: wide } = getImageProps({ ...common, src: "/images/aisle-wide.webp", width: 1920, height: 1080 });
  const { props: tall } = getImageProps({ ...common, src: "/images/aisle-tall.webp", width: 960, height: 1440 });
  return (
    <picture>
      <source media="(min-width: 64rem)" srcSet={wide.srcSet} sizes="100vw" />
      <img
        {...tall}
        alt=""
        className="absolute inset-0 size-full object-cover object-[50%_40%] lg:object-[50%_45%] rtl:lg:-scale-x-100"
      />
    </picture>
  );
}

export function PageHero({ title, lead, actions, size = "page" }: PageHeroProps) {
  const full = size === "full";
  return (
    <section
      className={`relative isolate flex overflow-hidden ${
        full ? "min-h-[min(100svh,60rem)]" : "min-h-[min(74svh,42rem)]"
      } items-end lg:items-center`}
    >
      <div className="absolute inset-0 -z-10">
        <AislePicture />
        {/* Keeps the navigation and text readable over the picture. */}
        <div className="absolute inset-0 bg-linear-to-t from-jet from-15% via-jet/70 via-50% to-transparent lg:bg-linear-to-r lg:from-jet/90 lg:from-10% lg:via-jet/55 lg:via-45% lg:to-transparent lg:to-80% rtl:lg:bg-linear-to-l" />
        <div className="absolute inset-x-0 top-0 h-32 bg-linear-to-b from-jet/80 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-jet to-transparent" />
      </div>
      <Container className={full ? "pt-40 pb-14 lg:pb-20" : "pt-36 pb-12 lg:pb-16"}>
        <div className="max-w-2xl">
          <h1 className={full ? "text-display" : "text-h1"}>{title}</h1>
          {lead && <p className="mt-6 max-w-xl text-lead text-soft/85">{lead}</p>}
          {actions && <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">{actions}</div>}
        </div>
      </Container>
    </section>
  );
}
