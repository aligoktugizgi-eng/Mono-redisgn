import localFont from "next/font/local";

/** One variable file covers every weight and width that the site sets, and all of its letters. assets/fonts/archivo.py makes it. */
export const archivo = localFont({
  src: "../fonts/archivo.woff2",
  weight: "400 600",
  declarations: [{ prop: "font-stretch", value: "62% 112%" }],
  variable: "--font-archivo",
  display: "swap",
  // Its stand-in is in globals.css.
  adjustFontFallback: false,
});
