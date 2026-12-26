import type { ReactNode } from "react";
import { MotionProvider } from "@/components/motion/motion-provider";
import { dictionaries } from "@/lib/dictionary";
import type { Locale } from "@/lib/routes";
import { Footer } from "./footer";
import { Navbar } from "./navbar";

interface RootShellProps {
  locale: Locale;
  fontClass: string;
  children: ReactNode;
}

export function RootShell({ locale, fontClass, children }: RootShellProps) {
  const text = dictionaries[locale];
  return (
    <html lang={locale} dir={text.dir} className={fontClass}>
      <body>
        <noscript>
          <style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style>
        </noscript>
        <a
          href="#main"
          className="fixed start-4 top-0 z-60 -translate-y-full rounded-cut bg-soft px-5 py-3 font-medium text-jet focus:translate-y-4"
        >
          {text.nav.skip}
        </a>
        <MotionProvider>
          <Navbar locale={locale} text={{ routes: text.routes, expertise: text.expertise, nav: text.nav }} />
          <main id="main" tabIndex={-1} className="outline-none">
            {children}
          </main>
          <Footer locale={locale} text={text} />
        </MotionProvider>
      </body>
    </html>
  );
}
