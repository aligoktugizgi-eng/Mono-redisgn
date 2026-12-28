import { Archivo } from "next/font/google";

/** One variable file covers every weight and width. latin-ext carries Turkish. */
export const archivo = Archivo({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
  // Its stand-in is in globals.css.
  adjustFontFallback: false,
});
