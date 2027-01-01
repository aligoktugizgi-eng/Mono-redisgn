import rows from "@/content/projects.json";
import type { ExpertiseKey, Locale } from "./routes";

/** Kinds of site. Sorted as in the company's catalogue of 2025 where that says what a project was, and from the names everywhere else. */
export const categories = {
  logistics: { tr: "Depo ve lojistik", en: "Warehouses & logistics", ar: "المستودعات واللوجستيات" },
  airport: { tr: "Havacılık", en: "Airports & aviation", ar: "المطارات والطيران" },
  border: { tr: "Gümrük ve sınır kapısı", en: "Customs & border gates", ar: "الجمارك والمعابر الحدودية" },
  port: { tr: "Liman ve tersane", en: "Ports & shipyards", ar: "الموانئ وأحواض السفن" },
  transport: { tr: "Yol ve terminal", en: "Roads & terminals", ar: "الطرق والمحطات" },
  retail: { tr: "AVM ve mağaza", en: "Shopping centres & stores", ar: "مراكز التسوق والمتاجر" },
  parking: { tr: "Otopark", en: "Car parks", ar: "مواقف السيارات" },
  residence: { tr: "Konut, otel ve ofis", en: "Homes, hotels & offices", ar: "المساكن والفنادق والمكاتب" },
  public: { tr: "Kamu, sağlık ve eğitim", en: "Public, health & education", ar: "المرافق العامة والصحة والتعليم" },
  automotive: { tr: "Otomotiv", en: "Automotive", ar: "صناعة السيارات" },
  metal: { tr: "Metal ve makine", en: "Metal & machinery", ar: "المعادن والآلات" },
  electrical: { tr: "Elektrik ve beyaz eşya", en: "Electrical & appliances", ar: "الكهرباء والأجهزة المنزلية" },
  building: { tr: "Cam, seramik ve yapı malzemesi", en: "Glass, ceramics & building materials", ar: "الزجاج والسيراميك ومواد البناء" },
  wood: { tr: "Mobilya ve ahşap", en: "Furniture & wood", ar: "الأثاث والأخشاب" },
  textile: { tr: "Tekstil ve deri", en: "Textiles & leather", ar: "النسيج والجلود" },
  packaging: { tr: "Plastik, kâğıt ve ambalaj", en: "Plastics, paper & packaging", ar: "البلاستيك والورق والتغليف" },
  chemical: { tr: "İlaç ve kimya", en: "Pharmaceuticals & chemicals", ar: "الأدوية والكيماويات" },
  food: { tr: "Gıda", en: "Food", ar: "الأغذية" },
  energy: { tr: "Enerji ve savunma", en: "Energy & defence", ar: "الطاقة والدفاع" },
  other: { tr: "Diğer", en: "Other", ar: "أخرى" },
} as const satisfies Record<string, Record<Locale, string>>;

export type Category = keyof typeof categories;
export const categoryIds = Object.keys(categories) as Category[];

export interface Project {
  /** Its number in the list on monoblok.com.tr. */
  n: number;
  name: string;
  district: string;
  city: string;
  /** In m². 0 where the list gives none. */
  area: number;
  category: Category;
  /** Where the name itself says what was applied. */
  system?: ExpertiseKey;
  ongoing: boolean;
}

type Row = [n: number, name: string, district: string, city: string, area: number, category: Category, system?: ExpertiseKey | "", ongoing?: 1];

/** All entries of /referanslarimiz/ on monoblok.com.tr, in its order. Spelling and capitals have been evened out. */
export const projects: Project[] = (rows as Row[]).map(([n, name, district, city, area, category, system, ongoing]) => ({
  n,
  name,
  district,
  city,
  area,
  category,
  system: system || undefined,
  ongoing: ongoing === 1,
}));

export const placeOf = ({ district, city }: Project) => [district, city].filter(Boolean).join(", ");
