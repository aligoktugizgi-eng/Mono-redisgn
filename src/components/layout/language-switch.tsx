"use client";

import clsx from "clsx";
import { usePathname } from "next/navigation";
import { locales, translatePath, type Locale } from "@/lib/routes";

const names: Record<Locale, string> = { tr: "Türkçe", en: "English", ar: "العربية" };

/**
 * Plain links, not next/link: each language has its own root layout,
 * so changing language is a full page load by design.
 */
export function LanguageSwitch({ locale, label, full }: { locale: Locale; label: string; full?: boolean }) {
  const pathname = usePathname();
  return (
    <ul aria-label={label} className="flex items-center">
      {locales.map((item) => (
        <li key={item}>
          <a
            href={translatePath(pathname, item)}
            hrefLang={item}
            lang={item}
            aria-label={full ? undefined : `${item.toUpperCase()}, ${names[item]}`}
            aria-current={item === locale ? "true" : undefined}
            className={clsx(
              "flex min-h-11 items-center text-small transition-colors",
              full ? "pe-6" : "min-w-9 justify-center",
              item === locale ? "font-semibold text-soft" : "text-muted hover:text-soft",
            )}
          >
            {full ? names[item] : item.toUpperCase()}
          </a>
        </li>
      ))}
    </ul>
  );
}
