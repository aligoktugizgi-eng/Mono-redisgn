export const locales = ["tr", "en", "ar"] as const;
export type Locale = (typeof locales)[number];

/** Every path matches the current monoblok.com.tr, so indexed URLs keep working. */
export const routes = {
  home: { tr: "/", en: "/en/", ar: "/ar/" },
  about: { tr: "/hakkimizda/", en: "/en/about/", ar: "/ar/about/" },
  monodizayn: { tr: "/mono-dizayn/", en: "/en/mono-design/", ar: "/ar/mono-design/" },
  expertise: { tr: "/uzmanliklarimiz/", en: "/en/expertise/", ar: "/ar/expertise/" },
  references: { tr: "/referanslarimiz/", en: "/en/references/", ar: "/ar/references/" },
  distributors: { tr: "/distributorluklerimiz/", en: "/en/distributors/", ar: "/ar/distributors/" },
  contact: { tr: "/iletisim/", en: "/en/contact/", ar: "/ar/contact/" },
  concrete: {
    tr: "/uzmanliklarimiz/zemin-beton-imalati/",
    en: "/en/expertise/industrial-floor-concrete/",
    ar: "/ar/expertise/sb-ardyat-alkhrsan/",
  },
  coating: {
    tr: "/uzmanliklarimiz/endustriyel-zemin-kaplama/",
    en: "/en/expertise/industrial-floor-coating/",
    ar: "/ar/expertise/kso-alardyat-alsnaaay/",
  },
  xcoat: {
    tr: "/uzmanliklarimiz/monofloor-x-coat/",
    en: "/en/expertise/monofloor-x-coat/",
    ar: "/ar/expertise/monofloor-x-coat/",
  },
  polishing: {
    tr: "/uzmanliklarimiz/beton-zemin-parlatma/",
    en: "/en/expertise/concrete-floor-polishing/",
    ar: "/ar/expertise/tlmyaa-ardyat-alkhrsan/",
  },
  levelling: {
    tr: "/uzmanliklarimiz/zemin-duzeltme/",
    en: "/en/expertise/floor-levelling/",
    ar: "/ar/expertise/tsoy-alardyat/",
  },
  testing: {
    tr: "/uzmanliklarimiz/performans-testlerimiz/",
    en: "/en/expertise/performance-testing/",
    ar: "/ar/expertise/akhtbaratna-lladaaa/",
  },
  maintenance: {
    tr: "/uzmanliklarimiz/endustriyel-zeminlerin-bakim-ve-onarimi/",
    en: "/en/expertise/industrial-floor-maintenance-repair/",
    ar: "/ar/expertise/syan-otrmym-alardyat-alsnaaay/",
  },
} as const satisfies Record<string, Record<Locale, string>>;

export type RouteKey = keyof typeof routes;

export const mainNav = [
  "about",
  "expertise",
  "monodizayn",
  "references",
  "distributors",
] as const satisfies readonly RouteKey[];

/** Work on floors that are already there. */
export const services = ["levelling", "testing", "maintenance"] as const satisfies readonly RouteKey[];
export type Service = (typeof services)[number];

export const expertiseNav = [
  "concrete",
  "coating",
  "xcoat",
  "polishing",
  ...services,
] as const satisfies readonly RouteKey[];

export type ExpertiseKey = (typeof expertiseNav)[number];

const withSlash = (path: string) => (path.endsWith("/") ? path : `${path}/`);

export function findRoute(pathname: string): RouteKey | undefined {
  const path = withSlash(pathname);
  return (Object.keys(routes) as RouteKey[]).find((key) =>
    locales.some((locale) => routes[key][locale] === path),
  );
}

/** The same page in another language, or that language's home page. */
export function translatePath(pathname: string, to: Locale): string {
  return routes[findRoute(pathname) ?? "home"][to];
}

export function isWithin(pathname: string, key: RouteKey, locale: Locale): boolean {
  return withSlash(pathname).startsWith(routes[key][locale]);
}

/** Path segments for a locale's catch-all page, without the locale prefix. */
export function slugsFor(locale: Locale): { slug: string[]; key: RouteKey }[] {
  return (Object.keys(routes) as RouteKey[])
    .filter((key) => key !== "home")
    .map((key) => {
      const parts = routes[key][locale].split("/").filter(Boolean);
      return { key, slug: locale === "tr" ? parts : parts.slice(1) };
    });
}
