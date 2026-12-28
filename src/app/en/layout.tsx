import type { ReactNode } from "react";
import { RootShell } from "@/components/layout/root-shell";
import { archivo } from "@/lib/fonts";
import { rootMetadata, rootViewport } from "@/lib/metadata";
import "../globals.css";

export const metadata = rootMetadata("en");
export const viewport = rootViewport;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <RootShell locale="en" fontClass={archivo.variable}>
      {children}
    </RootShell>
  );
}
