import type { Metadata } from "next";
import { RootShell } from "@/components/layout/root-shell";
import { NotFoundPage } from "@/components/pages/not-found";
import { dictionaries } from "@/lib/dictionary";
import { archivo } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = { title: `${dictionaries.tr.notFound.title} | Monoblok`, robots: { index: false } };

/** For wrong addresses in Turkish. Those below /en/ and /ar/ have their own, see next.config.ts. */
export default function GlobalNotFound() {
  return (
    <RootShell locale="tr" fontClass={archivo.variable}>
      <NotFoundPage locale="tr" />
    </RootShell>
  );
}
