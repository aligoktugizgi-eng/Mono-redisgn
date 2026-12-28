import type { Metadata, Viewport } from "next";
import { about } from "@/content/about";
import { brandsText } from "@/content/brands";
import { contactText } from "@/content/contact";
import { distributorsText } from "@/content/distributors";
import { expertiseOverview, expertiseText } from "@/content/expertise";
import { monodizayn } from "@/content/monodizayn";
import { referencesText } from "@/content/references";
import { dictionaries } from "./dictionary";
import { partnerText } from "./partners";
import type pictures from "./pictures.json";
import { locales, pathOf, slugsFor, type ExpertiseKey, type InnerPage, type Locale, type PartnerId, type RouteKey } from "./routes";
import { site } from "./site";

/** On a phone held sideways, pictures reach the edges of the glass. --spacing-gutter keeps the text clear of the camera. */
export const rootViewport: Viewport = { themeColor: "#050505", viewportFit: "cover" };

export function rootMetadata(locale: Locale): Metadata {
  const { meta } = dictionaries[locale];
  return {
    metadataBase: new URL(site.url),
    title: { default: meta.title, template: "%s | Monoblok" },
    description: meta.description,
    openGraph: preview(locale, "home"),
  };
}

const languages: Record<Locale, string> = { tr: "tr_TR", en: "en_GB", ar: "ar_AR" };

type Card = keyof typeof pictures.cards | PartnerId;

/** What a link to a page looks like in messages and on social media. assets/pictures.mjs makes a card for every page. */
function preview(locale: Locale, card: Card): Metadata["openGraph"] {
  const url = `/sized/cards/${card}.jpg`;
  return { type: "website", siteName: "Monoblok", locale: languages[locale], images: [{ url, width: 1200, height: 630 }] };
}

/** Canonical URL plus the same page in every language. */
export function alternatesFor(page: InnerPage, locale: Locale): Metadata["alternates"] {
  return {
    canonical: pathOf(page, locale),
    languages: {
      ...Object.fromEntries(locales.map((item) => [item, pathOf(page, item)])),
      "x-default": pathOf(page, "tr"),
    },
  };
}

export function pageForSlug(locale: Locale, slug: string[]): InnerPage | undefined {
  return slugsFor(locale).find((item) => item.slug.join("/") === slug.join("/"))?.page;
}

/** Title and description of a page below the home page. */
export function pageMetadata(locale: Locale, slug: string[]): Metadata {
  const page = pageForSlug(locale, slug);
  if (!page) return {};
  return { ...titleOf(page, locale), alternates: alternatesFor(page, locale), openGraph: preview(locale, page.partner ?? page.key) };
}

function titleOf({ key, partner }: InnerPage, locale: Locale): Metadata {
  if (partner) {
    const { name, category, short } = partnerText[locale][partner];
    return { title: `${name}${locale === "ar" ? "،" : ","} ${category}`, description: short };
  }
  return { title: dictionaries[locale].routes[key], description: leads[key]?.[locale].lead ?? expertiseText[locale][key as ExpertiseKey]?.lead };
}

const leads: Partial<Record<RouteKey, Record<Locale, { lead: string }>>> = {
  about,
  monodizayn,
  expertise: expertiseOverview,
  references: referencesText,
  distributors: distributorsText,
  brands: brandsText,
  contact: contactText,
};
