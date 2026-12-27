import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InnerPage } from "@/components/pages/inner-page";
import { pageForSlug, pageMetadata } from "@/lib/metadata";
import { slugsFor } from "@/lib/routes";

type Props = { params: Promise<{ slug: string[] }> };

export const dynamicParams = false;
export const generateStaticParams = () => slugsFor("en").map(({ slug }) => ({ slug }));
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => pageMetadata("en", (await params).slug);

export default async function Page({ params }: Props) {
  const page = pageForSlug("en", (await params).slug);
  if (!page) notFound();
  return <InnerPage locale="en" page={page} />;
}
