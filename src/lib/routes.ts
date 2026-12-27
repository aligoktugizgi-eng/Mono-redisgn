export const locales = ["tr", "en", "ar"] as const;
export type Locale = (typeof locales)[number];

/** Every path matches the current monoblok.com.tr, so indexed URLs keep working. Only "brands" is new. */
export const routes = {
  home: { tr: "/", en: "/en/", ar: "/ar/" },
  about: { tr: "/hakkimizda/", en: "/en/about/", ar: "/ar/about/" },
  monodizayn: { tr: "/mono-dizayn/", en: "/en/mono-design/", ar: "/ar/mono-design/" },
  expertise: { tr: "/uzmanliklarimiz/", en: "/en/expertise/", ar: "/ar/expertise/" },
  references: { tr: "/referanslarimiz/", en: "/en/references/", ar: "/ar/references/" },
  distributors: { tr: "/distributorluklerimiz/", en: "/en/distributors/", ar: "/ar/distributors/" },
  brands: { tr: "/markalarimiz/", en: "/en/brands/", ar: "/ar/brands/" },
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
  "brands",
] as const satisfies readonly RouteKey[];

/** Floors as a product. */
export const systems = ["concrete", "coating", "xcoat", "polishing"] as const satisfies readonly RouteKey[];
/** Work on floors that are already there. */
export const services = ["levelling", "testing", "maintenance"] as const satisfies readonly RouteKey[];
export type Service = (typeof services)[number];

export const expertiseNav = [...systems, ...services] as const satisfies readonly RouteKey[];

export type ExpertiseKey = (typeof expertiseNav)[number];

/** Product lines, each with a page below "distributors". The path is the same in every language, as on monoblok.com.tr. */
export const partnerIds = [
  "dramix",
  "adfil",
  "permaban",
  "rocland",
  "perk",
  "rinol-drt-polish",
  "rinol",
  "rinol-crete",
  "monoblok-flooring-test-laboratuvar",
  "monoblok-service",
  "perfector",
  "joint-fighter",
  "barikell",
] as const;
export type PartnerId = (typeof partnerIds)[number];

export const partnerPath = (id: PartnerId, locale: Locale) => `${routes.distributors[locale]}${id}/`;

const withSlash = (path: string) => (path.endsWith("/") ? path : `${path}/`);

/** Everything below the home page. */
export type InnerPage = { key: RouteKey; partner?: undefined } | { key: "distributors"; partner: PartnerId };

export const pathOf = ({ key, partner }: InnerPage, locale: Locale) => (partner ? partnerPath(partner, locale) : routes[key][locale]);

export const innerPages: InnerPage[] = [
  ...(Object.keys(routes) as RouteKey[]).filter((key) => key !== "home").map((key) => ({ key })),
  ...partnerIds.map((partner) => ({ key: "distributors" as const, partner })),
];

/** The same page in another language, or that language's home page. */
export function translatePath(pathname: string, to: Locale): string {
  const path = withSlash(pathname);
  const page = innerPages.find((item) => locales.some((locale) => pathOf(item, locale) === path));
  return page ? pathOf(page, to) : routes.home[to];
}

export function isWithin(pathname: string, key: RouteKey, locale: Locale): boolean {
  return withSlash(pathname).startsWith(routes[key][locale]);
}

/** Path segments for a locale's catch-all page, without the locale prefix. */
export function slugsFor(locale: Locale): { slug: string[]; page: InnerPage }[] {
  return innerPages.map((page) => {
    const parts = pathOf(page, locale).split("/").filter(Boolean);
    return { page, slug: locale === "tr" ? parts : parts.slice(1) };
  });
}
