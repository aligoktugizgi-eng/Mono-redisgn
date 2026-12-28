import type { Locale, RouteKey } from "@/lib/routes";

interface Brand {
  name: string;
  href: string;
  /** Logo in /photos/logos, pixels as in the file. A brand without one is set in type. */
  logo?: { src: string; width: number; height: number };
  photo: string;
  /** Where its work meets Monoblok's own pages. */
  related: RouteKey;
  text: Record<Locale, { short: string; field: string }>;
}

export const brandsText: Record<Locale, { title: string; lead: string; visit: string; related: string }> = {
  tr: {
    title: "Marka ailemiz",
    lead: "Monoblok ana uygulama gücünü, Scientific Floor ürün sistemleri ve Perfector/Scientifix uzmanlıklarıyla tamamlar.",
    visit: "Siteye git",
    related: "Monoblok’ta ilgili sayfa",
  },
  en: {
    title: "Our brand family",
    lead: "Monoblok complements its core application capability with Scientific Floor product systems and Perfector/Scientifix specialist services.",
    visit: "Visit site",
    related: "Related page at Monoblok",
  },
  ar: {
    title: "عائلة علاماتنا التجارية",
    lead: "تكمّل Monoblok قدرتها التنفيذية الأساسية بأنظمة منتجات Scientific Floor وخدمات Perfector وScientifix المتخصصة.",
    visit: "زيارة الموقع",
    related: "الصفحة ذات الصلة لدى Monoblok",
  },
};

/** The four brands on the home page of monoblok.com.tr, with the texts it gives them there and on its About page. */
export const brands: Brand[] = [
  {
    name: "Scientific Floor",
    href: "https://scientificfloor.com",
    logo: { src: "/photos/logos/scientific-floor.webp", width: 184, height: 54 },
    photo: "fresh-concrete",
    related: "distributors",
    text: {
      tr: { short: "Ürün sistemleri, teknik danışmanlık ve marka ekosistemi.", field: "Ürün sistemleri, teknik ürün aileleri ve malzeme seçimi." },
      en: { short: "Product systems, technical consultancy and a brand ecosystem.", field: "Product systems, technical product families and material selection." },
      ar: { short: "أنظمة المنتجات والاستشارات الفنية ومنظومة علامات تجارية.", field: "أنظمة المنتجات وعائلات المنتجات التقنية واختيار المواد." },
    },
  },
  {
    name: "Perfector Floor",
    href: "https://perfectorfloor.com/",
    logo: { src: "/photos/logos/perfector-brand.webp", width: 640, height: 145 },
    photo: "narrow-aisle",
    related: "levelling",
    text: {
      tr: { short: "Lazer kazıma, VNA ve zemin düzeltme hizmetleri.", field: "VNA, robot yolu ve hassas zemin düzeltme." },
      en: { short: "Laser grinding, VNA and floor-correction services.", field: "VNA, robot paths and precision floor levelling." },
      ar: { short: "خدمات الجلخ بالليزر وممرات VNA وتصحيح الأرضيات.", field: "ممرات VNA ومسارات الروبوت والتسوية الدقيقة للأرضيات." },
    },
  },
  {
    name: "Perfector Lab",
    href: "https://perfectorlab.com/",
    logo: { src: "/photos/logos/perfector-brand.webp", width: 640, height: 145 },
    photo: "deflectometer",
    related: "testing",
    text: {
      tr: { short: "Ölçüm, test, standart ve raporlama otoritesi.", field: "Ölçüm, test, standart ve teknik raporlama." },
      en: { short: "Measurement, testing, standards and reporting authority.", field: "Measurement, testing, standards and technical reporting." },
      ar: { short: "مرجع القياس والاختبار والمعايير وإعداد التقارير.", field: "القياس والاختبار والمعايير والتقارير التقنية." },
    },
  },
  {
    name: "Scientifix",
    href: "http://scientifix.com.tr/",
    photo: "crack-repair",
    related: "maintenance",
    text: {
      tr: { short: "Beton çatlak, derz ve lokal zemin tamiri.", field: "Çatlak, derz, lokal kırık ve hasar onarımı." },
      en: { short: "Concrete crack, joint and local floor repair.", field: "Crack, joint, local fracture and damage repair." },
      ar: { short: "إصلاح شقوق الخرسانة والفواصل والأرضيات موضعياً.", field: "إصلاح الشقوق والفواصل والكسور الموضعية والأضرار." },
    },
  },
];
