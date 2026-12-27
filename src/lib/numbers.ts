import type { Locale } from "./routes";

const formats: Record<Locale, Intl.NumberFormat> = {
  tr: new Intl.NumberFormat("tr"),
  en: new Intl.NumberFormat("en"),
  ar: new Intl.NumberFormat("ar-u-nu-latn"),
};

export const formatNumber = (value: number, locale: Locale) => formats[locale].format(value);
export const formatArea = (area: number, locale: Locale) => `${formatNumber(area, locale)} ${locale === "ar" ? "م²" : "m²"}`;
