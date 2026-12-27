import type { Metadata } from "next";
import { PageHero } from "@/components/layout/page-hero";
import { RootShell } from "@/components/layout/root-shell";
import { ButtonLink } from "@/components/ui/button";
import { dictionaries } from "@/lib/dictionary";
import { archivo } from "@/lib/fonts";
import "./globals.css";

const text = dictionaries.tr;

export const metadata: Metadata = { title: `${text.notFound.title} | Monoblok`, robots: { index: false } };

export default function GlobalNotFound() {
  return (
    <RootShell locale="tr" fontClass={archivo.variable}>
      <PageHero
        title={text.notFound.title}
        lead={text.notFound.lead}
        actions={<ButtonLink href="/">{text.notFound.back}</ButtonLink>}
      />
    </RootShell>
  );
}
