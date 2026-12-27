import pictures from "./pictures.json";

/** Tells next/image which file to load. assets/pictures.mjs makes them before a build. Anything wider is the original itself. */
export default function pictureLoader({ src, width }: { src: string; width: number }) {
  if (process.env.NODE_ENV === "development") return `${src}?w=${width}`;
  return pictures.widths.includes(width) ? `/sized/${width}${src}` : src;
}
