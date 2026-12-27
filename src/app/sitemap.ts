import type { MetadataRoute } from "next";
import { innerPages, locales, pathOf, type InnerPage } from "@/lib/routes";
import { site } from "@/lib/site";

export const dynamic = "force-static";

/** Every page in every language, each with its translations. */
export default function sitemap(): MetadataRoute.Sitemap {
  const url = (page: InnerPage, locale: (typeof locales)[number]) => new URL(pathOf(page, locale), site.url).href;
  return [{ key: "home" } as const, ...innerPages].flatMap((page) => {
    const languages = Object.fromEntries(locales.map((locale) => [locale, url(page, locale)]));
    return locales.map((locale) => ({ url: url(page, locale), alternates: { languages } }));
  });
}
