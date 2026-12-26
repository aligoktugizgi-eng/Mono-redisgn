import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StubPage } from "@/components/pages/stub";
import { dictionaries } from "@/lib/dictionary";
import { alternatesFor, keyForSlug } from "@/lib/metadata";
import { slugsFor } from "@/lib/routes";

type Props = { params: Promise<{ slug: string[] }> };

export const dynamicParams = false;
export const generateStaticParams = () => slugsFor("en").map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const key = keyForSlug("en", (await params).slug);
  if (!key) return {};
  return {
    title: dictionaries.en.routes[key],
    alternates: alternatesFor(key, "en"),
    robots: { index: false },
  };
}

export default async function Page({ params }: Props) {
  const key = keyForSlug("en", (await params).slug);
  if (!key) notFound();
  return <StubPage locale="en" routeKey={key} />;
}
