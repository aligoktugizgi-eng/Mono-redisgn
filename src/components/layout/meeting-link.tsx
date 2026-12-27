"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { expertiseNav, partnerIds, partnerPath, routes, type Locale } from "@/lib/routes";

/** The way to the enquiry form. From the page of a service or a product line, its name comes along as the subject. */
export function MeetingLink({ locale, children }: { locale: Locale; children: ReactNode }) {
  const here = usePathname();
  const about = expertiseNav.find((key) => routes[key][locale] === here) ?? partnerIds.find((id) => partnerPath(id, locale) === here);
  return (
    <ButtonLink href={`${routes.contact[locale]}${about ? `?about=${about}` : ""}`} size="lg" arrow className="max-sm:w-full">
      {children}
    </ButtonLink>
  );
}
