import type { Category } from "@/lib/projects";
import type { Locale } from "@/lib/routes";

export interface HomeText {
  /** One sentence in two parts: what the floor is, and what the coat makes of it. See PourSection. */
  pour: { before: string; after: string };
  engineering: { title: string; text: string };
  areas: { title: string; items: { field: string; title: string; text: string; photo: string; category: Category }[]; projects: string };
  references: { title: string; text: string; action: string };
  partners: { title: string; action: string };
}

const photos: [photo: string, category: Category][] = [
  ["warehouse", "logistics"],
  ["heavy-industry", "metal"],
  ["hangar", "airport"],
  ["public-hall", "public"],
];
const areas = (items: [field: string, title: string, text: string][]) =>
  items.map(([field, title, text], i) => {
    const [photo, category] = photos[i]!;
    return { field, title, text, photo, category };
  });

/** Texts of the home page of monoblok.com.tr, below its hero. */
export const homeText: Record<Locale, HomeText> = {
  tr: {
    pour: { before: "Ham beton", after: "eksiz tek bir yüzeye dönüşür." },
    engineering: {
      title: "Monoblok, endüstriyel zeminleri yalnızca bir uygulama işi olarak değil, işletme performansını taşıyan altyapı olarak ele alır.",
      text: "Keşif, MonoDizayn, doğru malzeme seçimi, uygulama ve performans testleri aynı teknik zincirin parçalarıdır.",
    },
    areas: {
      title: "Zemin nerede çalışıyorsa, performans orada başlar",
      projects: "Bu alandaki projeler",
      items: areas([
        ["Lojistik", "Antrepo ve depo", "Forklift trafiği, yüksek istif, milimetrik düzlük."],
        ["Üretim", "Ağır sanayi", "Kimyasal direnç, hijyen, eksiz kaplama."],
        ["Havacılık", "Hangar ve kargo", "Ağır trafik altında dayanım ve servis sürekliliği."],
        ["Tesis", "Genel alanlar", "Her koşula özel dizayn edilmiş çalışma zeminleri."],
      ]),
    },
    references: {
      title: "Sahadan referanslar",
      text: "30M+ m² uygulama deneyimi farklı sektör ve zemin ihtiyaçlarında sahaya taşındı.",
      action: "Tüm referanslar",
    },
    partners: { title: "Distribütör olduğumuz firmalar", action: "Portföyün tamamı" },
  },
  en: {
    pour: { before: "Bare concrete", after: "becomes one seamless surface." },
    engineering: {
      title: "Monoblok treats industrial floors as infrastructure that carries operational performance, not as a simple surface application.",
      text: "Survey, MonoDizayn, material selection, application and performance testing are managed as one technical chain.",
    },
    areas: {
      title: "Wherever the floor works, performance begins there",
      projects: "Projects of this kind",
      items: areas([
        ["Logistics", "Bonded warehouses and storage", "Forklift traffic, high stacking, millimetric flatness."],
        ["Production", "Heavy industry", "Chemical resistance, hygiene, seamless coating."],
        ["Aviation", "Hangar and cargo", "Durability and service continuity under heavy traffic."],
        ["Facility", "General areas", "Working floors custom-designed for every condition."],
      ]),
    },
    references: {
      title: "References from the field",
      text: "30M+ m² of application experience, delivered across different sectors and flooring needs.",
      action: "All references",
    },
    partners: { title: "Companies we distribute", action: "The whole portfolio" },
  },
  ar: {
    pour: { before: "الخرسانة العارية", after: "تتحول إلى سطح واحد بلا فواصل." },
    engineering: {
      title: "تتعامل Monoblok مع الأرضيات الصناعية بوصفها بنية تحتية تحمل أداء التشغيل، لا مجرد تطبيق سطحي.",
      text: "تُدار المعاينة وMonoDizayn واختيار المواد والتنفيذ واختبارات الأداء كسلسلة تقنية واحدة.",
    },
    areas: {
      title: "حيث تعمل الأرضية يبدأ الأداء",
      projects: "مشاريع من هذا النوع",
      items: areas([
        ["اللوجستيات", "المستودعات والتخزين", "حركة الرافعات الشوكية والتكديس العالي واستواء بالمليمتر."],
        ["الإنتاج", "الصناعات الثقيلة", "مقاومة كيميائية ونظافة وكسوة متصلة."],
        ["الطيران", "الحظائر والشحن", "متانة واستمرارية خدمة تحت الحركة الثقيلة."],
        ["المنشآت", "المناطق العامة", "أرضيات عمل مصممة خصيصاً لكل ظرف."],
      ]),
    },
    references: {
      title: "مراجع من الميدان",
      text: "أكثر من 30 مليون م² من خبرة التنفيذ في قطاعات واحتياجات مختلفة.",
      action: "جميع المراجع",
    },
    partners: { title: "الشركات التي نوزّع منتجاتها", action: "المحفظة كاملة" },
  },
};
