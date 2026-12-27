import type { Category } from "@/lib/projects";
import type { Locale } from "@/lib/routes";

interface Sector extends Record<Locale, string> {
  /** The project category that holds this kind of site, where there is one. */
  category?: Category;
}

export const sectorsTitle: Record<Locale, string> = {
  tr: "Ortak paydaları sağlam zeminleri, ortak tercihleri Monoblok",
  en: "Their common ground is solid flooring, their common choice is Monoblok",
  ar: "القاسم المشترك بينها الأرضية المتينة، وخيارها المشترك Monoblok",
};

/** The sectors named on monoblok.com.tr, in its order. */
export const sectors: Sector[] = [
  { tr: "Fabrika", en: "Factory", ar: "مصنع" },
  { tr: "Liman", en: "Port", ar: "ميناء", category: "port" },
  { tr: "Dağıtım Merkezi", en: "Distribution Centre", ar: "مركز توزيع", category: "logistics" },
  { tr: "Havalimanı", en: "Airport", ar: "مطار", category: "airport" },
  { tr: "Otopark", en: "Car Park", ar: "موقف سيارات", category: "parking" },
  { tr: "Meydan", en: "Plaza", ar: "ساحة" },
  { tr: "TIR Parkı", en: "Truck Park", ar: "موقف شاحنات", category: "border" },
  { tr: "Antrepo", en: "Bonded Warehouse", ar: "مستودع جمركي", category: "logistics" },
  { tr: "Rezidans Otel", en: "Residence Hotel", ar: "فندق سكني", category: "residence" },
  { tr: "Terminal", en: "Terminal", ar: "محطة", category: "transport" },
  { tr: "Soğuk Hava Deposu", en: "Cold Store", ar: "مستودع تبريد", category: "logistics" },
  { tr: "Lastik Deposu", en: "Tyre Warehouse", ar: "مستودع إطارات" },
  { tr: "AVM", en: "Shopping Centre", ar: "مركز تسوق", category: "retail" },
  { tr: "Akaryakıt İstasyonu", en: "Fuel Station", ar: "محطة وقود", category: "transport" },
  { tr: "İlaç Endüstrisi", en: "Pharmaceutical Industry", ar: "صناعة الأدوية", category: "chemical" },
  { tr: "Gümrük Alanı", en: "Customs Area", ar: "منطقة جمركية", category: "border" },
  { tr: "Yaya ve Taşıt Yolu", en: "Pedestrian and Vehicle Road", ar: "طريق للمشاة والمركبات", category: "transport" },
  { tr: "Doğalgaz Santrali", en: "Natural Gas Plant", ar: "محطة غاز طبيعي" },
  { tr: "Stok Sahası", en: "Stock Yard", ar: "ساحة تخزين" },
  { tr: "Savunma Sanayi", en: "Defence Industry", ar: "الصناعة الدفاعية", category: "energy" },
  { tr: "Termik Santral", en: "Thermal Power Plant", ar: "محطة حرارية" },
  { tr: "Hastane", en: "Hospital", ar: "مستشفى", category: "public" },
  { tr: "Gıda Tesisi", en: "Food Facility", ar: "منشأة غذائية", category: "food" },
  { tr: "Enerji Santrali", en: "Power Plant", ar: "محطة طاقة", category: "energy" },
];
