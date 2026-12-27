import ar from "./expertise.ar.json";
import en from "./expertise.en.json";
import tr from "./expertise.tr.json";
import type { ExpertiseKey, Locale } from "@/lib/routes";
import type { Entry } from "./types";

export interface ExpertiseText {
  title: string;
  lead: string;
  steps: { title: string; items: Entry[] };
  statement: string;
  points?: string[];
  /** A value and what it stands for. */
  data?: Entry[];
  /** Where a surface suits. */
  uses?: Entry[];
  tests?: [name: string, measures: string, text: string][];
  questions?: { title: string; items: Entry[] };
}

/** Texts of the seven pages below /uzmanliklarimiz/ on monoblok.com.tr. */
export const expertiseText = { tr, en, ar } as unknown as Record<Locale, Record<ExpertiseKey, ExpertiseText>>;

interface OverviewText {
  lead: string;
  concrete: { title: string; text: string; items: [title: string, text: string, to: "monodizayn" | "dramix" | "rocland"][] };
  guide: { title: string; text: string; items: Entry[]; action: string };
}

/** From the home page and /uzmanliklarimiz/ on monoblok.com.tr. */
export const expertiseOverview: Record<Locale, OverviewText> = {
  tr: {
    lead: "Yeni zemin imalatından endüstriyel kaplamaya, hassas düzeltmeden performans testlerine kadar zeminin her aşamasını tek elden, proje disipliniyle yönetiyoruz.",
    concrete: {
      title: "Betonun beş yolu",
      text: "Dizayndan derzsiz, eksiz ve dikişsiz beton sistemlerine, taze beton yüzey çözümlerine uzanan uzmanlık.",
      items: [
        ["MonoDizayn", "Trafik, yük, raf sistemi, beton sınıfı ve derz kurgusunu uygulamadan önce tek projede tanımlar.", "monodizayn"],
        ["Derzsiz Beton", "Geniş beton panellerde derz sayısını ve derz kaynaklı bakım ihtiyacını azaltmaya odaklanan zemin sistemi.", "dramix"],
        ["Eksiz Beton", "Donatı, beton reçetesi ve saha uygulamasını birlikte ele alarak sürekli ve yüksek performanslı beton zeminler oluşturur.", "dramix"],
        ["SigmaSlab", "Geniş açıklıklarda derzleri azaltmayı, taşıma kapasitesini ve operasyon sürekliliğini birlikte hedefleyen mühendislik çözümü.", "dramix"],
        ["Wet-to-Wet", "Taze beton üzerine yaş uygulanan yüzey sistemini beton dökümüyle aynı iş akışında planlar.", "rocland"],
      ],
    },
    guide: {
      title: "Hangi ihtiyaç hangi çözümle başlar?",
      text: "Projenin ölçeği, mevcut zemin durumu, trafik yükü ve operasyon koşulları doğru hizmet akışını belirler.",
      items: [
        ["Yeni uygulama", "Beton imalatı, kaplama, parlatma, test ve teslim sürecinin birlikte yönetilmesi."],
        ["Mevcut zemin", "Hasar, yıpranma, tozuma, parlaklık kaybı, kaplama yenileme veya bakım planı."],
        ["Tamamlayıcı uzmanlık", "Ürün sistemi, ölçüm ve raporlama, hassas düzeltme veya lokal hasar gerektiren konular ilgili teknik ekiplerle birlikte değerlendirilir."],
      ],
      action: "İhtiyacı paylaş",
    },
  },
  en: {
    lead: "From new floor concrete to industrial coating, from precision levelling to performance testing, we manage every stage of the floor with a single project discipline.",
    concrete: {
      title: "Five ways with concrete",
      text: "Expertise that runs from design to jointless and seamless concrete systems and fresh-concrete surface solutions.",
      items: [
        ["MonoDizayn", "Defines traffic, loads, racking, concrete class and joint strategy in one project before construction.", "monodizayn"],
        ["Jointless concrete", "A floor system focused on reducing joint count and joint-related maintenance across wide concrete panels.", "dramix"],
        ["Seamless concrete", "Combines reinforcement, concrete mix and site execution to create continuous, high-performance concrete floors.", "dramix"],
        ["SigmaSlab", "An engineered solution targeting fewer joints, load capacity and operational continuity across wide spans.", "dramix"],
        ["Wet-to-wet", "Plans a wet-applied surface system over fresh concrete within the same construction workflow.", "rocland"],
      ],
    },
    guide: {
      title: "Which need starts with which solution?",
      text: "Project scale, existing floor condition, traffic load and operating conditions determine the right service flow.",
      items: [
        ["New application", "Concrete manufacturing, coating, polishing, testing and delivery managed together."],
        ["Existing floor", "Damage, wear, dusting, loss of gloss, coating renewal or a maintenance plan."],
        ["Complementary expertise", "Product systems, measurement and reporting, precision levelling or local damage are handled with the relevant technical teams."],
      ],
      action: "Share your need",
    },
  },
  ar: {
    lead: "من صب الأرضية الجديدة إلى الكسوة الصناعية، ومن التسوية الدقيقة إلى اختبارات الأداء، ندير كل مرحلة من مراحل الأرضية بانضباط مشروع واحد.",
    concrete: {
      title: "خمسة مسارات للخرسانة",
      text: "خبرة تمتد من التصميم إلى أنظمة الخرسانة دون فواصل والمتصلة وحلول أسطح الخرسانة الطرية.",
      items: [
        ["MonoDizayn", "تحدد الحركة والأحمال ونظام الرفوف وفئة الخرسانة وخطة الفواصل في مشروع واحد قبل التنفيذ.", "monodizayn"],
        ["خرسانة دون فواصل", "نظام أرضيات يركز على تقليل عدد الفواصل وما يرتبط بها من صيانة في الألواح الخرسانية الواسعة.", "dramix"],
        ["خرسانة متصلة", "تجمع بين التسليح وخلطة الخرسانة والتنفيذ الميداني لأرضيات خرسانية متصلة وعالية الأداء.", "dramix"],
        ["SigmaSlab", "حل هندسي يستهدف تقليل الفواصل وقدرة التحمل واستمرارية التشغيل معاً في المساحات الواسعة.", "dramix"],
        ["Wet-to-Wet", "يخطط لنظام سطحي يُطبق رطباً على الخرسانة الطرية ضمن سير العمل نفسه.", "rocland"],
      ],
    },
    guide: {
      title: "أي احتياج يبدأ بأي حل؟",
      text: "يحدد حجم المشروع وحالة الأرضية القائمة وحمل الحركة وظروف التشغيل مسار الخدمة الصحيح.",
      items: [
        ["تطبيق جديد", "إدارة إنتاج الخرسانة والكسوة والتلميع والاختبار والتسليم معاً."],
        ["أرضية قائمة", "الضرر والتآكل والتغبّر وفقدان اللمعان وتجديد الكسوة أو خطة الصيانة."],
        ["خبرة تكميلية", "تُعالج أنظمة المنتجات والقياس والتقارير والتسوية الدقيقة والأضرار الموضعية مع الفرق التقنية المختصة."],
      ],
      action: "شارك احتياجك",
    },
  },
};

interface ExpertiseLabels {
  points: string;
  uses: string;
  gallery: string;
  products: string;
  projects: string;
  allProjects: string;
  tests: string;
  next: string;
}

/** Headings of the parts these pages share. */
export const expertiseLabels: Record<Locale, ExpertiseLabels> = {
  tr: {
    points: "Zemine ne kazandırır",
    uses: "Nerede kullanılır",
    gallery: "Sahadan ve yüzeyden",
    products: "Kullandığımız ürün grupları",
    projects: "Bu uygulamanın kayıtlı olduğu projeler",
    allProjects: "Tümünü referanslarda gör",
    tests: "Sahada neyi ölçüyoruz",
    next: "Sıradaki uzmanlık",
  },
  en: {
    points: "What it gives the floor",
    uses: "Where it is used",
    gallery: "On site and up close",
    products: "Product lines we use",
    projects: "Projects recorded with this work",
    allProjects: "See all in the references",
    tests: "What we measure on site",
    next: "Next in our expertise",
  },
  ar: {
    points: "ماذا يضيف إلى الأرضية",
    uses: "أين يُستخدم",
    gallery: "من الموقع وعن قرب",
    products: "المنتجات التي نستخدمها",
    projects: "مشاريع سُجّل فيها هذا العمل",
    allProjects: "عرض الكل في المراجع",
    tests: "ماذا نقيس في الموقع",
    next: "الخبرة التالية",
  },
};

interface ComparisonText {
  before: string;
  after: string;
  compare: string;
  note: string;
  levelling: Entry;
  maintenance: Entry;
}

/** For the pictures of one floor before and after the work. */
export const comparison: Record<Locale, ComparisonText> = {
  tr: {
    before: "Önce",
    after: "Sonra",
    compare: "Önceki ve sonraki zemini karşılaştırın",
    note: "Temsili görsel.",
    levelling: ["Aynı koridor, düzeltmeden önce ve sonra", "Çizgiyi zeminin üzerinde sürükleyin. Dalgalı zeminde lambaların yansıması kıvrılır, kot düzelince düz bir çizgi olur."],
    maintenance: ["Aynı zemin, yenilemeden önce ve sonra", "Çizgiyi zeminin üzerinde sürükleyin. Aşınan yüzey ışığı dağıtır, yenilenen yüzey onu yeniden boydan boya taşır."],
  },
  en: {
    before: "Before",
    after: "After",
    compare: "Compare the floor before and after",
    note: "Illustration.",
    levelling: ["The same aisle, before and after levelling", "Drag the line across the floor. Where it is uneven, the reflection of the lamps bends. Once it is level, it runs straight."],
    maintenance: ["The same floor, before and after renewal", "Drag the line across the floor. A worn surface scatters the light, a renewed one carries it from end to end again."],
  },
  ar: {
    before: "قبل",
    after: "بعد",
    compare: "قارن الأرضية قبل العمل وبعده",
    note: "صورة توضيحية.",
    levelling: ["الممر نفسه قبل التسوية وبعدها", "اسحب الخط فوق الأرضية. ينحني انعكاس المصابيح حيث الأرضية غير مستوية، ويصبح مستقيماً بعد تسويتها."],
    maintenance: ["الأرضية نفسها قبل التجديد وبعده", "اسحب الخط فوق الأرضية. السطح المتآكل يبعثر الضوء، والسطح المجدَّد يحمله من جديد من طرف إلى طرف."],
  },
};
