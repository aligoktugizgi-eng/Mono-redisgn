import pictures from "./pictures.json";

/** Tells next/image which file to load. assets/pictures.mjs makes them before a build. */
export default function pictureLoader({ src, width }: { src: string; width: number }) {
  if (process.env.NODE_ENV === "development") return `${src}?w=${width}`;
  return pictures.widths.includes(width) ? `/sized/${width}${src}` : src;
}

/** The same files as AVIF, which keeps more of a floor's grain in less data. A browser that cannot read it takes the WebP beside it. */
export const avif = (srcSet?: string) => (process.env.NODE_ENV === "development" ? undefined : srcSet?.replaceAll(".webp", ".avif"));
