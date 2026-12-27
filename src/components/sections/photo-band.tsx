import type { ReactNode } from "react";
import { Lamp, Reveal } from "@/components/motion/marks";
import { Photo } from "@/components/ui/photo";
import { Container } from "@/components/ui/section";

interface PhotoBandProps {
  photo: string;
  title: string;
  children?: ReactNode;
}

/** A photograph as wide as the window, with a few words on it. It opens as it is scrolled to, see data-opens. */
export function PhotoBand({ photo, title, children }: PhotoBandProps) {
  return (
    <section data-lamp-ground className="relative isolate flex min-h-[min(92svh,54rem)] items-end">
      <div data-opens className="absolute inset-0 -z-10 isolate overflow-hidden">
        <Photo name={photo} sizes="(orientation: portrait) 200vw, 100vw" />
        <Lamp />
        <div className="absolute inset-0 bg-linear-to-t from-jet/90 via-jet/20 to-transparent" />
      </div>
      <Container className="py-section-tight">
        <Reveal className="max-w-3xl">
          <h2 data-reveal="lines" className={title.length > 90 ? "max-w-2xl text-h2" : "text-h1"}>
            {title}
          </h2>
          {children && (
            <p data-reveal className="mt-4 max-w-xl text-lead text-soft/85">
              {children}
            </p>
          )}
        </Reveal>
      </Container>
    </section>
  );
}
