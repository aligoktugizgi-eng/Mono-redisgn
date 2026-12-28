import Image, { getImageProps, type ImageProps } from "next/image";
import type { Framing } from "@/lib/opening-picture";
import { avif } from "@/lib/picture-loader";

/** A picture from /public as AVIF, or as WebP where a browser cannot read that. Otherwise it is next/image. */
export function Picture(image: ImageProps & { src: string }) {
  return (
    <picture className="contents">
      <source type="image/avif" srcSet={avif(getImageProps(image).props.srcSet)} sizes={image.sizes} />
      <Image {...image} />
    </picture>
  );
}

/** For a <picture> with an <img> of the upright one: the wide one where `media` holds, each of them as AVIF or WebP. */
export function Sources({ picture: { wide, tall }, media }: { picture: Framing; media: string }) {
  return (
    <>
      <source type="image/avif" media={media} srcSet={avif(wide.srcSet)} sizes={wide.sizes} />
      <source media={media} srcSet={wide.srcSet ?? wide.src} sizes={wide.sizes} />
      <source type="image/avif" srcSet={avif(tall.srcSet)} sizes={tall.sizes} />
    </>
  );
}
