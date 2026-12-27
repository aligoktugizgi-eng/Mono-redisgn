"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import type { SystemId } from "@/lib/floor-systems";
import { fetchOpening } from "./fetch-opening";

interface SystemLinkProps {
  system: SystemId;
  href: string;
  className?: string;
  children: ReactNode;
}

/** Leads from a film at rest to the page that opens with the same picture. Once the link has been on show for a moment, that picture is fetched. */
export function SystemLink({ system, href, className, children }: SystemLinkProps) {
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let wait = 0;
    const observer = new IntersectionObserver((entries) => {
      window.clearTimeout(wait);
      if (entries.at(-1)?.isIntersecting) wait = window.setTimeout(() => fetchOpening(system), 400);
    });
    if (holder.current) observer.observe(holder.current);
    return () => {
      window.clearTimeout(wait);
      observer.disconnect();
    };
  }, [system]);

  return (
    <div ref={holder} className={className}>
      <ButtonLink href={href} data-turn="match" variant="secondary" arrow>
        {children}
      </ButtonLink>
    </div>
  );
}
