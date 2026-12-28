import clsx from "clsx";
import type { CSSProperties, ReactNode } from "react";
import { Drift, Lamp } from "@/components/motion/marks";
import { Framed } from "@/components/ui/framed";
import { Container } from "@/components/ui/section";
import { openingPhoto, openingPicture, type OpeningPicture } from "@/lib/opening-picture";
import { photoFocus } from "@/lib/photos";

interface PageHeroProps {
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  picture?: OpeningPicture;
  /** A photograph from /photos in its place. */
  photo?: string;
  /** Live layer drawn over the still picture, under the text. */
  stage?: ReactNode;
  /** "full" for the home page, "page" for inner pages. */
  size?: "full" | "page";
  /** The scenes of a film. The picture fills the window and stays behind them until the last one has passed. */
  children?: ReactNode;
}

/**
 * --away grows while the live scene follows the scrolling, to 1 when its first camera move is over. The text
 * leaves first, then the shade behind it. Without live 3D it stays 0 and nothing fades.
 */
const text = { opacity: "calc(1 - 1.8 * var(--away, 0))" };
const shade = { opacity: "calc(1.45 - 1.45 * var(--away, 0))" };

export function PageHero({ title, lead, actions, picture = "aisle", photo, stage, size = "page", children }: PageHeroProps) {
  const full = size === "full";
  const film = Boolean(children);
  /** On upright screens the scene of an inner page plays above its text. */
  const above = Boolean(stage) && !full && !film;
  return (
    <section data-lamp-ground className="group/page relative isolate overflow-hidden supports-[overflow:clip]:overflow-clip">
      {/* The picture stays where it is while the page moves on over it, so its track reaches further than the section. */}
      <div className={clsx("absolute inset-x-0 top-0 -z-10", film ? "h-full" : full ? "h-[calc(100%+100lvh)] motion-reduce:h-full" : "h-[200%] motion-reduce:h-full")}>
        <div data-cover={size} className={clsx("sticky top-0", film ? "h-lvh" : full ? "h-lvh motion-reduce:h-full" : "h-1/2 motion-reduce:h-full")}>
          <div className={full ? "push-in absolute inset-0" : undefined}>
            <Framed picture={photo ? openingPhoto(photo) : openingPicture(picture)} fetchPriority="high" className={photo && "animate-settle"} style={{ "--focus": photo && photoFocus[photo] } as CSSProperties} />
          </div>
          {photo && <Lamp />}
          {stage}
          {/* Keeps the navigation and text readable over the picture. */}
          <div
            style={film ? undefined : shade}
            className={clsx(
              "absolute inset-0 bg-linear-to-t from-jet from-15% via-jet/70 via-48% to-transparent to-72% lg:bg-linear-to-r lg:from-jet/95 lg:from-15% lg:via-jet/70 lg:to-transparent rtl:lg:bg-linear-to-l",
              above ? "lg:via-36% lg:to-60%" : "lg:via-42% lg:to-80%",
            )}
          />
          {/* The menu crosses the lamps of the hall. Its shade is as dark as its own backdrop once the page has been scrolled. */}
          <div className="absolute inset-x-0 top-0 h-24 bg-linear-to-b from-jet/45 to-transparent lg:h-40 lg:from-jet/84 lg:from-32% lg:via-jet/45 lg:via-60%" />
        </div>
      </div>
      {/* The last picture of a film leaves with the page. Its lower edge is the dark of the next section. */}
      {film && <div className="absolute inset-x-0 bottom-0 -z-10 h-[28svh] bg-linear-to-t from-jet to-transparent" />}
      <div data-cover-text={size} className="relative">
        <div
          className={clsx(
            "flex items-end lg:items-center",
            film ? "min-h-svh" : full ? "min-h-[min(100svh,60rem)]" : "min-h-[min(74svh,42rem)]",
            above && "portrait:min-h-[74svh] portrait:items-end",
          )}
          data-drift-scope
        >
          <Container className={clsx(full || film ? "pt-40 pb-14 lg:pb-20" : "pt-36 pb-12 lg:pb-16", above && "portrait:pt-76 portrait:md:pt-104")}>
            <Drift by={-34} to={0} className="max-w-2xl">
              {/* On narrow screens the light on the floor runs behind the text, so a shade travels with it. Where the screen is wider, it fades out sideways. */}
              <div
                style={text}
                className={clsx(
                  "relative max-lg:before:absolute max-lg:before:-inset-x-gutter max-lg:before:-inset-y-16 max-lg:before:-z-10 max-lg:before:bg-linear-to-b max-lg:before:from-transparent max-lg:before:via-jet/75 max-lg:before:via-30% max-lg:before:to-transparent",
                  "sm:max-lg:before:-end-32 sm:max-lg:before:mask-[linear-gradient(to_right,black_70%,transparent)] sm:max-lg:rtl:before:mask-[linear-gradient(to_left,black_70%,transparent)]",
                )}
              >
                <h1 className={`animate-focus ${full ? "text-display" : "text-h1"}`}>{title}</h1>
                {lead && <p className="mt-6 max-w-xl animate-focus text-lead text-soft/85 [animation-delay:140ms]">{lead}</p>}
                {actions && (
                  <div className="mt-9 flex animate-focus flex-col gap-3 [animation-delay:260ms] sm:flex-row sm:flex-wrap">{actions}</div>
                )}
              </div>
            </Drift>
          </Container>
        </div>
        {/* Room for the camera to travel down to the floor before the next section slides over it. */}
        {full && <div className="h-[60svh] motion-reduce:hidden" />}
        {!film && <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-linear-to-t from-jet to-transparent" />}
      </div>
      {children}
    </section>
  );
}
