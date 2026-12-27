import type { NextConfig } from "next";
import pictures from "./src/lib/pictures.json";

const { widths } = pictures;

const config: NextConfig = {
  // The current site uses trailing slashes. Keeping them preserves every indexed URL.
  trailingSlash: true,
  poweredByHeader: false,
  // assets/pictures.mjs makes all sizes before the build. The converter that next/image has built in would do it while the
  // first visitor waits, and up to Next 16.5 a picture that someone leaves half-loaded can block it for everybody.
  images: {
    loader: "custom",
    loaderFile: "./src/lib/picture-loader.ts",
    imageSizes: widths.filter((width) => width < 640),
    deviceSizes: [...widths.filter((width) => width >= 640), 2400],
  },
  experimental: { globalNotFound: true },
  // A wrong address below /en/ or /ar/ is answered in that language. All others get global-not-found.tsx.
  rewrites: async () => ({
    beforeFiles: [],
    afterFiles: [],
    fallback: ["en", "ar"].map((locale) => ({ source: `/${locale}/:path*`, destination: `/${locale}/missing/` })),
  }),
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
    {
      source: "/:folder(images|photos|sized)/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
    },
  ],
};

export default config;
