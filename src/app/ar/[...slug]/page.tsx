import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InnerPage } from "@/components/pages/inner-page";
import { pageForSlug, pageMetadata } from "@/lib/metadata";
import { slugsFor } from "@/lib/routes";

type Props = { params: Promise<{ slug: string[] }> };

export const dynamicParams = false;
export const generateStaticParams = () => slugsFor("ar").map(({ slug }) => ({ slug }));
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => pageMetadata("ar", (await params).slug);

export default async function Page({ params }: Props) {
  const page = pageForSlug("ar", (await params).slug);
  if (!page) notFound();
  return <InnerPage locale="ar" page={page} />;
}
