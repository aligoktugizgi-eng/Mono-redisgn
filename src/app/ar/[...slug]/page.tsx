import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StubPage } from "@/components/pages/stub";
import { dictionaries } from "@/lib/dictionary";
import { alternatesFor, keyForSlug } from "@/lib/metadata";
import { slugsFor } from "@/lib/routes";

type Props = { params: Promise<{ slug: string[] }> };

export const dynamicParams = false;
export const generateStaticParams = () => slugsFor("ar").map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const key = keyForSlug("ar", (await params).slug);
  if (!key) return {};
  return {
    title: dictionaries.ar.routes[key],
    alternates: alternatesFor(key, "ar"),
    robots: { index: false },
  };
}

export default async function Page({ params }: Props) {
  const key = keyForSlug("ar", (await params).slug);
  if (!key) notFound();
  return <StubPage locale="ar" routeKey={key} />;
}
