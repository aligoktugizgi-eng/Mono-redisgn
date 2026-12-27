import type { Metadata } from "next";
import { NotFoundPage } from "@/components/pages/not-found";
import { dictionaries } from "@/lib/dictionary";

export const metadata: Metadata = { title: dictionaries.en.notFound.title };

export default function NotFound() {
  return <NotFoundPage locale="en" />;
}
