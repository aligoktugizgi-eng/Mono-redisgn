import type { Metadata } from "next";
import { dictionaries } from "./dictionary";
import { locales, routes, slugsFor, type Locale, type RouteKey } from "./routes";
import { site } from "./site";

export function rootMetadata(locale: Locale): Metadata {
  const { meta } = dictionaries[locale];
  return {
    metadataBase: new URL(site.url),
    title: { default: meta.title, template: "%s | Monoblok" },
    description: meta.description,
    openGraph: { type: "website", siteName: "Monoblok", locale, images: ["/images/aisle-wide.webp"] },
  };
}

/** Canonical URL plus the same page in every language. */
export function alternatesFor(key: RouteKey, locale: Locale): Metadata["alternates"] {
  return {
    canonical: routes[key][locale],
    languages: {
      ...Object.fromEntries(locales.map((item) => [item, routes[key][item]])),
      "x-default": routes[key].tr,
    },
  };
}

export function keyForSlug(locale: Locale, slug: string[]): RouteKey | undefined {
  return slugsFor(locale).find((item) => item.slug.join("/") === slug.join("/"))?.key;
}
