import type { Thing } from "@/components/three/bench/world";
import type { Category } from "@/lib/projects";
import type { Locale } from "@/lib/routes";

export interface HomeText {
  /** The stage with things to pick up, see BenchStage. */
  bench: {
    title: string;
    text: string;
    surface: string;
    hint: string;
    lift: string;
    things: Record<Thing, string>;
    floors: string;
    note: string;
  };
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
    bench: {
      title: "Kaldırın. Esnetin. Bırakın.",
      text: "Elastik bir halka, çelik bir bilye ve bir beton küp. Hepsi aynı zemine düşüyor.",
      surface: "Zemin üzerinde elastik halka, çelik bilye ve beton küp bulunan 3D sahne. Bakış açısını ok tuşlarıyla, yakınlığı artı ve eksi tuşlarıyla değiştirin.",
      hint: "Birini tutup kaldırın. Çevresine bakmak için boşluktan sürükleyin.",
      lift: "Kaldırıp bırakın",
      things: { ring: "Halka", ball: "Çelik bilye", cube: "Beton küp" },
      floors: "Zemin sistemi",
      note: "Sahne bir canlandırmadır, test sonucu değildir.",
    },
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
    bench: {
      title: "Lift it. Stretch it. Let it go.",
      text: "An elastic ring, a steel ball and a concrete cube. They all land on the same floor.",
      surface: "3D scene with an elastic ring, a steel ball and a concrete cube on a floor. Look around with the arrow keys, move closer with plus and minus.",
      hint: "Pick one up. Drag beside it to look around.",
      lift: "Lift and drop",
      things: { ring: "Ring", ball: "Steel ball", cube: "Concrete cube" },
      floors: "Floor system",
      note: "The scene is an illustration, not a test result.",
    },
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
    bench: {
      title: "ارفعه. مدّه. أفلته.",
      text: "حلقة مرنة وكرة فولاذية ومكعب خرساني، تسقط كلها على الأرضية نفسها.",
      surface: "مشهد ثلاثي الأبعاد فيه حلقة مرنة وكرة فولاذية ومكعب خرساني على أرضية. غيّر زاوية النظر بمفاتيح الأسهم والقرب بمفتاحي زائد وناقص.",
      hint: "التقط أحدها. واسحب بجانبه لتغيير زاوية النظر.",
      lift: "ارفع وأفلت",
      things: { ring: "الحلقة", ball: "الكرة الفولاذية", cube: "المكعب الخرساني" },
      floors: "نظام الأرضية",
      note: "المشهد توضيحي وليس نتيجة اختبار.",
    },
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
