import { IBM_Plex_Sans_Arabic } from "next/font/google";

/** Imported only by the Arabic layout, so other visitors never download it. */
export const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-arabic",
  display: "swap",
});
