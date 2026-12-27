import type { FloorPart, PartnerGroup } from "@/lib/partners";
import type { Locale } from "@/lib/routes";
import type { Entry } from "./types";

interface DistributorsText {
  title: string;
  lead: string;
  portfolio: { title: string; text: string; all: string; groups: Record<PartnerGroup, string>; filter: string; open: string };
  promise: Entry;
  supply: { title: string; text: string; points: Entry[] };
  detail: {
    back: string;
    site: string;
    ask: string;
    where: string;
    parts: Record<FloorPart, string>;
    used: string;
    previous: string;
    next: string;
  };
}

/** Texts of /distributorluklerimiz/ on monoblok.com.tr. */
export const distributorsText: Record<Locale, DistributorsText> = {
  tr: {
    title: "Birinci elden tedarik ederiz",
    lead: "Dünyanın önde gelen endüstriyel zemin teknolojilerini yakından takip eder; sıkça kullandığımız ürünlerin distribütörlüğünü üstleniriz. Birinci elden tedarik, kesintisiz hammadde ve ekonomik üretim avantajını müşterimize aktarırız.",
    portfolio: {
      title: "Teknoloji portföyü",
      text: "Çelik fiber, sentetik fiber, derz sistemleri, yüzey sertleştirici ve yüksek performans yapı kimyasalları: birlikte çalıştığımız markaların ürünlerini doğrudan tedarik eder ve sahada uygularız.",
      all: "Tümü",
      groups: { fibre: "Fiber Donatı", joint: "Derz Sistemleri", chemicals: "Yapı Kimyasalları", surface: "Yüzey ve Yardımcı" },
      filter: "Ürün grubuna göre süz",
      open: "İncele",
    },
    promise: ["Distribütörlük", "Zeminleri daha güçlendirecek, daha hızlı ve daha ekonomik üretecek bir ürün varsa o mutlaka Monoblok'un portföyündedir."],
    supply: {
      title: "Birinci el tedarik neden önemli?",
      text: "Stratejik ürünlerin distribütörlüğünü üstlenmek, projelerimizde hammadde tedarikini garanti altına alır, tedarik zincirindeki kesintileri ortadan kaldırır ve maliyeti düşürür.",
      points: [
        ["Doğrudan kaynak", "Sıkça kullandığımız ürünleri doğrudan üreticiden veya distribütörden temin ederiz."],
        ["Ekonomik üretim", "Birinci el satın alma, ekonomik üretim ve müşteri avantajı sağlar."],
        ["Güvenli takvim", "Kesintisiz hammadde tedariki, proje takvimini güvence altına alır."],
      ],
    },
    detail: {
      back: "Tüm portföy",
      site: "Üretici sitesi",
      ask: "Ürün ve tedarik için görüşelim",
      where: "Zeminde nerede çalışır",
      parts: { ground: "Altyapı", concrete: "Beton", joint: "Derz", hardener: "Yüzey sertleştirici", coating: "Kaplama", surface: "Yüzey" },
      used: "Kullanıldığı uzmanlık",
      previous: "Önceki",
      next: "Sonraki",
    },
  },
  en: {
    title: "We source first-hand",
    lead: "We closely track the world's leading industrial flooring technologies and hold the distributorship of the products we use most. First-hand sourcing, uninterrupted raw material supply and cost-efficient production are passed on to our customers.",
    portfolio: {
      title: "Technology portfolio",
      text: "Steel fibre, synthetic fibre, joint systems, surface hardeners and high-performance construction chemicals: we source the products of the brands we partner with directly, and apply them on site.",
      all: "All",
      groups: { fibre: "Fibre Reinforcement", joint: "Joint Systems", chemicals: "Construction Chemicals", surface: "Surface & Auxiliary" },
      filter: "Filter by product group",
      open: "Explore",
    },
    promise: ["Distributorship", "If there is a product that will make floors stronger, faster and more economical to produce, it is in Monoblok's portfolio."],
    supply: {
      title: "Why first-hand supply matters",
      text: "Holding the distributorship of strategic products secures raw material supply on our projects, removes supply-chain interruptions and lowers cost.",
      points: [
        ["Direct source", "We source the products we use most directly from the manufacturer or distributor."],
        ["Economical production", "First-hand purchasing delivers cost-efficient production and a real advantage for our customers."],
        ["A safe schedule", "Uninterrupted raw material supply protects the project schedule."],
      ],
    },
    detail: {
      back: "Whole portfolio",
      site: "Manufacturer's site",
      ask: "Ask about products and supply",
      where: "Where it works in the floor",
      parts: { ground: "Subgrade", concrete: "Concrete", joint: "Joint", hardener: "Surface hardener", coating: "Coating", surface: "Surface" },
      used: "Used in",
      previous: "Previous",
      next: "Next",
    },
  },
  ar: {
    title: "نورّد من المصدر مباشرة",
    lead: "نتابع عن كثب أحدث تقنيات الأرضيات الصناعية في العالم، ونحصل على وكالة المنتجات التي نستخدمها بكثرة، وننقل إلى عملائنا ميزة التوريد من المصدر والإمداد المستمر بالمواد الخام والإنتاج الاقتصادي.",
    portfolio: {
      title: "محفظة التقنيات",
      text: "الألياف الفولاذية والاصطناعية وأنظمة الفواصل ومقسّيات السطح والمواد الكيميائية الإنشائية عالية الأداء: نورّد منتجات العلامات التي نتعاون معها مباشرة وننفذها في الموقع.",
      all: "الكل",
      groups: { fibre: "ألياف التسليح", joint: "أنظمة الفواصل", chemicals: "كيماويات إنشائية", surface: "السطح والمواد المساعدة" },
      filter: "تصفية حسب مجموعة المنتجات",
      open: "استعراض",
    },
    promise: ["الوكالة والتوزيع", "إذا كان هناك منتج يجعل الأرضيات أقوى وأسرع وأكثر اقتصاداً في الإنتاج، فهو ضمن محفظة Monoblok."],
    supply: {
      title: "لماذا يهم التوريد من المصدر مباشرة؟",
      text: "الحصول على وكالة المنتجات الاستراتيجية يضمن توريد المواد الخام في مشاريعنا، ويزيل انقطاعات سلسلة التوريد، ويخفض التكلفة.",
      points: [
        ["مصدر مباشر", "نورّد المنتجات التي نستخدمها بكثرة مباشرة من المصنّع أو الموزّع."],
        ["إنتاج اقتصادي", "يوفر الشراء من المصدر إنتاجاً اقتصادياً وميزة حقيقية لعملائنا."],
        ["جدول زمني آمن", "يحمي الإمداد المستمر بالمواد الخام الجدول الزمني للمشروع."],
      ],
    },
    detail: {
      back: "المحفظة كاملة",
      site: "موقع الشركة المصنّعة",
      ask: "اسأل عن المنتجات والتوريد",
      where: "أين تعمل في الأرضية",
      parts: { ground: "الطبقة التحتية", concrete: "الخرسانة", joint: "الفاصل", hardener: "مقسّي السطح", coating: "الكسوة", surface: "السطح" },
      used: "تُستخدم في",
      previous: "السابق",
      next: "التالي",
    },
  },
};
