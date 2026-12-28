import type { ReactNode } from "react";
import { RootShell } from "@/components/layout/root-shell";
import { archivo } from "@/lib/fonts";
import { rootMetadata, rootViewport } from "@/lib/metadata";
import "../globals.css";

export const metadata = rootMetadata("tr");
export const viewport = rootViewport;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <RootShell locale="tr" fontClass={archivo.variable}>
      {children}
    </RootShell>
  );
}
