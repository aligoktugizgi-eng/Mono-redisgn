import type { NextConfig } from "next";

const config: NextConfig = {
  // The current site uses trailing slashes. Keeping them preserves every indexed URL.
  trailingSlash: true,
  images: { formats: ["image/avif", "image/webp"] },
  experimental: { globalNotFound: true },
};

export default config;
