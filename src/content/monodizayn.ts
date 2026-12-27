import type { ExpertiseKey, Locale } from "@/lib/routes";
import type { Entry } from "./types";

interface MonoDizaynText {
  title: string;
  lead: string;
  start: string;
  drawing: { title: string; text: string; before: string; after: string; compare: string };
  process: { title: string; text: string; steps: Entry[] };
  analysis: { title: string; text: string; points: Entry[] };
  decisions: { title: string; text: string; label: string; items: [title: string, text: string, links: ExpertiseKey[]][] };
  next: { title: string; items: [key: ExpertiseKey, text: string][] };
}

/** Texts of /mono-dizayn/ on monoblok.com.tr. Those of `drawing` are ours, and describe our own illustration. */
export const monodizayn: Record<Locale, MonoDizaynText> = {
  tr: {
    title: "Sağlam zeminler için önce MonoDizayn",
    lead: "MonoDizayn, zeminin görünen yüzeyinden önce altında çalışan sistemi kurar: altyapı, beton, kaplama, trafik, iklim ve bakım stratejisi aynı projede birleşir.",
    start: "Çizimden zemine",
    drawing: {
      title: "Çizimden zemine",
      text: "Bir kaplama sisteminin kesiti, önce kâğıtta, sonra sahada. Çizgiyi sürükleyin: bir yanda tasarlanan katmanlar, diğer yanda uygulanan zemin. Görsel temsilidir, ölçekli değildir.",
      before: "Çizim",
      after: "Zemin",
      compare: "Çizimi ve uygulanan zemini karşılaştırın",
    },
    process: {
      title: "Kalemden uygulamaya",
      text: "Planlama aşaması ne kadar doğruysa sahadaki uygulama o kadar hızlı, kontrollü ve sürdürülebilir ilerler.",
      steps: [
        ["İhtiyaç tespiti", "Operasyon, trafik, ekipman, yük ve çevresel koşullar okunur."],
        ["Saha değerlendirmesi", "Altyapı, yüzey, nem, mukavemet ve mevcut hasarlar incelenir."],
        ["Sistem seçimi", "Beton, kaplama, X-COAT, parlatma, düzeltme veya bakım seçenekleri ayrıştırılır."],
        ["Uygulama planı", "Zamanlama, ekipman, operasyon kesintisi ve kalite kontrol adımları belirlenir."],
        ["Kontrol", "Uygulama kararları test ve saha kontrolleriyle doğrulanır."],
      ],
    },
    analysis: {
      title: "Her saha aynı zemini istemez",
      text: "Bir depo koridorunun ihtiyacıyla bir gıda üretim alanının, ilaç fabrikasının veya kimyasal üretim tesisinin ihtiyacı aynı değildir. MonoDizayn bu farkı projenin başında görünür hale getirir.",
      points: [
        ["Kullanım", "Kullanım amacı, trafik yoğunluğu ve araç tipleri."],
        ["Ekipman", "Makina parkurları, raf sistemi, VNA veya robot yolu ihtiyacı."],
        ["Altyapı", "Beton altyapı, nem, yüzey sıcaklığı ve mukavemet koşulları."],
        ["Beklenti", "Hijyen, kimyasal direnç, kaymazlık ve bakım beklentisi."],
      ],
    },
    decisions: {
      title: "Doğru çözüm, doğru sorularla seçilir",
      text: "MonoDizayn çıktısı tek bir ürün önerisi değil; uygulama, malzeme, test ve bakım planını beraber tarif eden proje kararıdır.",
      label: "Projeniz hangisine yakın?",
      items: [
        ["Yeni tesis", "Beton imalatı, derz planı, yüzey sertleştirici, kaplama veya parlatma stratejisi birlikte kurgulanır.", ["concrete", "coating", "polishing"]],
        ["Yenileme", "Mevcut yüzeyin durumu, operasyon kesintisi, ekonomik yenileme ve bakım planı değerlendirilir.", ["xcoat", "maintenance"]],
        ["Hassas operasyon", "VNA, robot rotası ve yüksek raflı depolarda zemin geometrisi ayrıca ele alınır.", ["levelling"]],
        ["Teknik kanıt", "Deflektometre, Tramex, Schmidt ve gerekli ölçüm adımları uygulama planına bağlanır.", ["testing"]],
      ],
    },
    next: {
      title: "Nereden devam edilir",
      items: [
        ["concrete", "Beton imalatı ve uygulama katmanlarıyla başlayan projeler."],
        ["xcoat", "Yoğun trafikli alanlarda hızlı ve ekonomik yüzey yenileme."],
        ["testing", "Uygulama öncesi ve sonrası teknik testlerle karar doğrulama."],
      ],
    },
  },
  en: {
    title: "Strong floors start with MonoDizayn",
    lead: "MonoDizayn builds the system working beneath the visible surface before the surface itself: substructure, concrete, coating, traffic, climate and maintenance strategy come together in one project.",
    start: "From drawing to floor",
    drawing: {
      title: "From drawing to floor",
      text: "A section through a coating system, first on paper, then on site. Drag the line: on one side the layers as designed, on the other the floor as built. Illustration, not to scale.",
      before: "Drawing",
      after: "Floor",
      compare: "Compare the drawing and the finished floor",
    },
    process: {
      title: "From the pen to the application",
      text: "The more accurate the planning stage, the faster, more controlled and more sustainable the work on site.",
      steps: [
        ["Needs assessment", "Operation, traffic, equipment, load and environmental conditions are read."],
        ["Site evaluation", "Substructure, surface, moisture, strength and existing damage are examined."],
        ["System selection", "Concrete, coating, X-COAT, polishing, correction or maintenance options are separated."],
        ["Application plan", "Timing, equipment, operational downtime and quality-control steps are defined."],
        ["Control", "Application decisions are verified with tests and field controls."],
      ],
    },
    analysis: {
      title: "Not every site wants the same floor",
      text: "A warehouse aisle does not need what a food-production area, a pharmaceutical plant or a chemical plant needs. MonoDizayn makes this difference visible at the very start of the project.",
      points: [
        ["Use", "Intended use, traffic intensity and vehicle types."],
        ["Equipment", "Machine fleet, racking system, VNA or robot-path requirements."],
        ["Substructure", "Concrete substructure, moisture, surface temperature and strength conditions."],
        ["Expectations", "Hygiene, chemical resistance, slip resistance and maintenance expectations."],
      ],
    },
    decisions: {
      title: "The right solution is chosen with the right questions",
      text: "The MonoDizayn output is not a single product recommendation. It is a project decision that describes application, material, testing and maintenance together.",
      label: "Which one is closest to your project?",
      items: [
        ["New facility", "Concrete production, joint plan, surface hardener, coating or polishing strategy are designed together.", ["concrete", "coating", "polishing"]],
        ["Renovation", "The condition of the existing surface, operational downtime, economical renewal and the maintenance plan are evaluated.", ["xcoat", "maintenance"]],
        ["Precision operation", "Floor geometry is handled separately for VNA, robot paths and high-rack warehouses.", ["levelling"]],
        ["Technical proof", "Deflectometer, Tramex, Schmidt and the required measurement steps are linked to the application plan.", ["testing"]],
      ],
    },
    next: {
      title: "Where to go next",
      items: [
        ["concrete", "Projects that begin with concrete production and application layers."],
        ["xcoat", "Fast and economical surface renewal in high-traffic areas."],
        ["testing", "Decisions verified with technical tests before and after application."],
      ],
    },
  },
  ar: {
    title: "الأرضيات القوية تبدأ بـ MonoDizayn",
    lead: "تبني MonoDizayn النظام العامل تحت السطح الظاهر قبل السطح نفسه: البنية التحتية والخرسانة والكسوة والحركة والمناخ واستراتيجية الصيانة تجتمع كلها في مشروع واحد.",
    start: "من الرسم إلى الأرضية",
    drawing: {
      title: "من الرسم إلى الأرضية",
      text: "مقطع في نظام كسوة، على الورق أولاً ثم في الموقع. اسحب الخط: في جهة الطبقات كما صُمّمت، وفي الجهة الأخرى الأرضية كما نُفّذت. رسم توضيحي وليس بمقياس.",
      before: "الرسم",
      after: "الأرضية",
      compare: "قارن الرسم بالأرضية المنفَّذة",
    },
    process: {
      title: "من التصميم إلى التنفيذ",
      text: "كلما كانت مرحلة التخطيط أدق، سار التنفيذ الميداني بشكل أسرع وأكثر تحكماً واستدامة.",
      steps: [
        ["تحديد الاحتياج", "تُقرأ ظروف التشغيل والحركة والمعدات والأحمال والبيئة."],
        ["تقييم الموقع", "تُفحص البنية التحتية والسطح والرطوبة والمتانة والأضرار القائمة."],
        ["اختيار النظام", "تُفرز خيارات الخرسانة والكسوة وX-COAT والتلميع والتصحيح والصيانة."],
        ["خطة التطبيق", "يُحدَّد الجدول الزمني والمعدات وانقطاع التشغيل وخطوات مراقبة الجودة."],
        ["المراقبة", "يُتحقق من قرارات التطبيق عبر الاختبارات والفحوصات الميدانية."],
      ],
    },
    analysis: {
      title: "ليس كل موقع يريد الأرضية نفسها",
      text: "احتياج ممر المستودع ليس كاحتياج منطقة إنتاج غذائي أو مصنع أدوية أو مصنع كيماويات. تجعل MonoDizayn هذا الفارق واضحاً منذ بداية المشروع.",
      points: [
        ["الاستخدام", "الاستخدام المقصود وكثافة الحركة وأنواع المركبات."],
        ["المعدات", "أسطول الآلات ونظام الرفوف ومتطلبات ممرات VNA أو الروبوت."],
        ["البنية التحتية", "البنية التحتية الخرسانية والرطوبة ودرجة حرارة السطح وظروف المتانة."],
        ["التوقعات", "النظافة والمقاومة الكيميائية ومقاومة الانزلاق وتوقعات الصيانة."],
      ],
    },
    decisions: {
      title: "يُختار الحل الصحيح بالأسئلة الصحيحة",
      text: "ناتج MonoDizayn ليس توصية بمنتج واحد، بل قرار مشروع يصف التنفيذ والمواد والاختبار والصيانة معاً.",
      label: "أيها أقرب إلى مشروعك؟",
      items: [
        ["منشأة جديدة", "يُصمَّم صب الخرسانة وخطة الفواصل ومقسّي السطح واستراتيجية الكسوة أو التلميع معاً.", ["concrete", "coating", "polishing"]],
        ["التجديد", "تُقيَّم حالة السطح القائم وانقطاع التشغيل والتجديد الاقتصادي وخطة الصيانة.", ["xcoat", "maintenance"]],
        ["عملية دقيقة", "تُعالَج هندسة الأرضية بشكل خاص في ممرات VNA ومسارات الروبوتات والمستودعات ذات الرفوف العالية.", ["levelling"]],
        ["الإثبات التقني", "تُربط قياسات الدفلكتوميتر وTramex وSchmidt وخطوات القياس اللازمة بخطة التطبيق.", ["testing"]],
      ],
    },
    next: {
      title: "إلى أين نتابع",
      items: [
        ["concrete", "مشاريع تبدأ بصب الخرسانة وطبقات التطبيق."],
        ["xcoat", "تجديد سريع واقتصادي للسطح في المناطق ذات الحركة الكثيفة."],
        ["testing", "التحقق من القرار عبر اختبارات تقنية قبل التطبيق وبعده."],
      ],
    },
  },
};
