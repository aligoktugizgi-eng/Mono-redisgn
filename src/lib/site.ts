export const site = {
  url: "https://monoblok.com.tr",
  phone: { label: "+90 216 456 1839", href: "tel:+902164561839" },
  email: { label: "info@monoblok.com.tr", href: "mailto:info@monoblok.com.tr" },
  map: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    "Gardenya Plaza 7/1, Ataşehir Bulvarı, Ataşehir, İstanbul",
  )}`,
  brands: [
    { name: "Scientific Floor", href: "https://scientificfloor.com" },
    { name: "Perfector Floor", href: "https://perfectorfloor.com/" },
    { name: "Perfector Lab", href: "https://perfectorlab.com/" },
    { name: "Scientifix", href: "http://scientifix.com.tr/" },
  ],
} as const;
