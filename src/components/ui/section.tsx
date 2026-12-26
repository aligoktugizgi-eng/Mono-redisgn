import clsx from "clsx";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

type Tone = "jet" | "soft" | "raised";
type Space = "normal" | "tight" | "none";

const tones: Record<Tone, string> = { jet: "bg-jet", soft: "bg-jet-soft", raised: "bg-jet-raised" };
const spaces: Record<Space, string> = { normal: "py-section", tight: "py-section-tight", none: "" };

export function Container({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return <div className={clsx("mx-auto w-full max-w-page px-gutter", className)} {...props} />;
}

interface SectionProps extends ComponentPropsWithoutRef<"section"> {
  tone?: Tone;
  space?: Space;
}

/** A full-width band with the page container inside. */
export function Section({ tone = "jet", space = "normal", className, children, ...props }: SectionProps) {
  return (
    <section className={clsx(tones[tone], spaces[space], className)} {...props}>
      <Container>{children}</Container>
    </section>
  );
}

interface SectionHeadingProps {
  title: ReactNode;
  lead?: ReactNode;
  action?: ReactNode;
  id?: string;
}

export function SectionHeading({ title, lead, action, id }: SectionHeadingProps) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-x-12 gap-y-6 lg:mb-14">
      <div className="max-w-2xl">
        <h2 id={id} className="text-h2">
          {title}
        </h2>
        {lead && <p className="mt-4 text-lead text-muted">{lead}</p>}
      </div>
      {action}
    </div>
  );
}

/** Laser datum line. Use it once per view to mark a level, not as a general divider. */
export function DatumLine({ className }: { className?: string }) {
  return <div aria-hidden="true" className={clsx("datum", className)} />;
}
