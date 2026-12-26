import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StubPage } from "@/components/pages/stub";
import { dictionaries } from "@/lib/dictionary";
import { alternatesFor, keyForSlug } from "@/lib/metadata";
import { slugsFor } from "@/lib/routes";

type Props = { params: Promise<{ slug: string[] }> };

export const dynamicParams = false;
export const generateStaticParams = () => slugsFor("tr").map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const key = keyForSlug("tr", (await params).slug);
  if (!key) return {};
  return {
    title: dictionaries.tr.routes[key],
    alternates: alternatesFor(key, "tr"),
    robots: { index: false },
  };
}

export default async function Page({ params }: Props) {
  const key = keyForSlug("tr", (await params).slug);
  if (!key) notFound();
  return <StubPage locale="tr" routeKey={key} />;
}
