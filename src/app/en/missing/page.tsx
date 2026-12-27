import { notFound } from "next/navigation";

/** Wrong addresses below /en/ are led here by next.config.ts. It answers with status 404 and shows not-found.tsx. */
export default function Missing() {
  notFound();
}
