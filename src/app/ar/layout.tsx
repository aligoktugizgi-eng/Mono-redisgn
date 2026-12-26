import type { ReactNode } from "react";
import { RootShell } from "@/components/layout/root-shell";
import { archivo } from "@/lib/fonts";
import { plexArabic } from "@/lib/fonts-arabic";
import { rootMetadata } from "@/lib/metadata";
import "../globals.css";

export const metadata = rootMetadata("ar");
export const viewport = { themeColor: "#050505" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <RootShell locale="ar" fontClass={`${archivo.variable} ${plexArabic.variable}`}>
      {children}
    </RootShell>
  );
}
