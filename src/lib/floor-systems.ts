import type { ExpertiseKey, Locale } from "./routes";

/**
 * The four floor systems on monoblok.com.tr. Each id is also its page in routes.ts.
 * Figures and product names below come from those pages. Do not add others here without a source.
 */
export const systemIds = ["coating", "xcoat", "polishing", "concrete"] as const satisfies readonly ExpertiseKey[];
export type SystemId = (typeof systemIds)[number];

/** The layer picked when a system opens, counted from the surface down. */
export const stars: Record<SystemId, number> = { coating: 1, xcoat: 1, polishing: 1, concrete: 2 };

export interface LayerText {
  name: string;
  /** For the narrow tabs on phones. */
  short: string;
  role: string;
  text: string;
}

export interface SystemText {
  /** One fact under the system's name. */
  tag: string;
  /** From the surface down. */
  layers: readonly [LayerText, LayerText, LayerText, LayerText];
  image: string;
}

export interface FloorText {
  eyebrow: string;
  title: string;
  lead: string;
  systemsLabel: string;
  list: string;
  viewer: string;
  hint: string;
  /** Leads back to the first view after the model has been turned. */
  reset: string;
  /** Name of the slider that pulls the layers apart. */
  gap: string;
  zoomIn: string;
  zoomOut: string;
  explode: string;
  assemble: string;
  scale: string;
  open: string;
  /** Leads down to the film on a system's own page. */
  build: string;
  systems: Record<SystemId, SystemText>;
}

export const floorText: Record<Locale, FloorText> = {
  tr: {
    eyebrow: "Sistem anatomisi",
    title: "Her katmanda mühendislik.",
    lead: "Endüstriyel zemin sistemini döndürün, inceleyin ve katmanlarını tek tek seçin.",
    systemsLabel: "Zemin sistemleri",
    list: "Zemin katmanları",
    viewer: "Döndürülebilir 3D zemin kesiti. Çevirmek için ok tuşlarını, yakınlaşmak için artı ve eksi tuşlarını kullanın.",
    hint: "Sürükleyip çevirin. Bir katmanı basılı tutup kaldırın.",
    reset: "Görünümü sıfırla",
    gap: "Katmanlar arasındaki mesafe",
    zoomIn: "Yakınlaştır",
    zoomOut: "Uzaklaştır",
    explode: "Katmanları ayır",
    assemble: "Katmanları birleştir",
    scale: "Kesit temsilidir, kalınlıklar ölçekli değildir. Her sistem projeye göre belirlenir.",
    open: "Bu sistemi inceleyin",
    build: "Katman katman görün",
    systems: {
      coating: {
        tag: "RINOL epoksi ve poliüretan",
        image: "Donatılı beton, astar, epoksi kaplama ve şeffaf son kattan oluşan dört katmanlı endüstriyel zemin kesiti",
        layers: [
          {
            name: "Koruyucu Son Kat",
            short: "Son kat",
            role: "Parlaklık ve kayma direnci",
            text: "Yüksek parlaklık, kimyasal dayanım ve kayma direnci sunan, UV dayanımlı şeffaf son kat.",
          },
          {
            name: "Epoksi Kaplama Sistemi",
            short: "Epoksi",
            role: "Aşınma ve darbe dayanımı",
            text: "Kimyasala, aşınmaya ve darbeye üstün dayanım sağlayan, çok katlı yüksek performanslı epoksi.",
          },
          {
            name: "Astar Kat",
            short: "Astar",
            role: "Aderans ve yüzey kapatma",
            text: "Maksimum aderans sağlamak ve alt yüzeyi kapatmak için geliştirilmiş, betona işleyen astar.",
          },
          {
            name: "Donatılı Beton Taban",
            short: "Beton",
            role: "Taşıma ve çatlak kontrolü",
            text: "Yapısal bütünlük ve çatlak kontrolü için çelik lifle güçlendirilmiş, yüksek dayanımlı beton plak.",
          },
        ],
      },
      xcoat: {
        tag: "3 kata varan aşınma direnci",
        image: "Mevcut beton zemin üzerinde astar ve derin parlak siyah MONOFLOOR X-COAT kaplama kesiti",
        layers: [
          {
            name: "Parlak Yüzey",
            short: "Yüzey",
            role: "Hijyen ve kolay temizlik",
            text: "Parlak, hijyenik ve kolay temizlenen yüzey. Yoğun trafikli alanları hızla yeniler.",
          },
          {
            name: "MONOFLOOR X-COAT",
            short: "X-COAT",
            role: "20 mg Taber aşınma değeri",
            text: "Özel formüle edilmiş, yeni nesil yüksek performanslı epoksi reçine. Klasik çok katlı epoksiye göre 3 kata varan aşınma direnci.",
          },
          {
            name: "Astar Kat",
            short: "Astar",
            role: "Hazırlıkta belirlenir",
            text: "Astar kararı, yüzey değerlendirildikten sonra verilir. Kaplama hazırlanmış zemine tutunur.",
          },
          {
            name: "Mevcut Beton Zemin",
            short: "Beton",
            role: "Değerlendirme ve hazırlık",
            text: "Yıpranmış zemin önce değerlendirilir, sonra hazırlanır. Uygulama, işletmenin planına göre zamanlanır.",
          },
        ],
      },
      polishing: {
        tag: "RINOL DRT Polish",
        image: "Elmas adımlarla kademeli olarak parlatılan ve kimyasal olarak korunan beton zemin kesiti",
        layers: [
          {
            name: "Kimyasal Yüzey Koruması",
            short: "Koruma",
            role: "Leke ve aşınma direnci",
            text: "Parlatılan yüzey kimyasal olarak korunur. Zemin cam gibi parlar ve lekeye karşı direnci artar.",
          },
          {
            name: "200# Parlatma",
            short: "200#",
            role: "Üçüncü elmas adımı",
            text: "En ince elmas adımı. Birkaç geçişte beton, taşlarını gösteren parlak bir yüzeye dönüşür.",
          },
          {
            name: "50# ve 100# Aşındırma",
            short: "50–100#",
            role: "İlk iki elmas adımı",
            text: "Pürüzlü, matlaşmış veya kirlenmiş üst yüzey, elmas aşındırıcılarla birkaç geçişte alınır.",
          },
          {
            name: "Beton Taban",
            short: "Beton",
            role: "Hazırlık ve kür",
            text: "Delikler doldurulur, çatlaklar sabitlenir. Yeni beton, parlatmadan önce en az 10–14 gün kür görür.",
          },
        ],
      },
      concrete: {
        tag: "Dramix çelik lif donatı",
        image: "Beton altı örtü, çelik lifli beton, lazerli serim ve perdahlı yüzeyden oluşan beton zemin kesiti",
        layers: [
          {
            name: "Mekanik Perdah",
            short: "Perdah",
            role: "Sıkı ve düzgün yüzey",
            text: "Taze beton helikopterle mekanik olarak perdahlanır. PERK yüzey sertleştirici yüzeyi güçlendirir.",
          },
          {
            name: "Lazerli Beton Serimi",
            short: "Serim",
            role: "Eksiz ve düzlemsel",
            text: "Laser Screed betonu eksiz ve yüksek düzlemsellikte serer.",
          },
          {
            name: "Çelik Lifli Beton",
            short: "Çelik lif",
            role: "Taşıma ve çatlak kontrolü",
            text: "Donatı olarak Dramix çelik lif veya ADFIL sentetik lif kullanılır.",
          },
          {
            name: "Beton Altı Örtü",
            short: "Örtü",
            role: "Test edilmiş alt zemin",
            text: "Alt zemin test edilip kotu kontrol edildikten sonra, beton dökülmeden önce serilir.",
          },
        ],
      },
    },
  },
  en: {
    eyebrow: "System Anatomy",
    title: "Every Layer. Engineered.",
    lead: "Rotate, inspect, and select each layer of the complete industrial flooring system.",
    systemsLabel: "Floor systems",
    list: "Floor layers",
    viewer: "Rotatable 3D floor section. Use the arrow keys to turn it, and plus or minus to zoom.",
    hint: "Drag to rotate. Hold a layer to lift it.",
    reset: "Reset view",
    gap: "Distance between the layers",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    explode: "Separate layers",
    assemble: "Assemble layers",
    scale: "Illustrative section. Thicknesses are not to scale, and every system is specified per project.",
    open: "View this system",
    build: "See it layer by layer",
    systems: {
      coating: {
        tag: "RINOL epoxy and polyurethane",
        image: "Cutaway of an industrial floor in four layers: reinforced concrete, primer, epoxy coating and a clear top coat",
        layers: [
          {
            name: "Protective Top Coat",
            short: "Top coat",
            role: "Gloss and slip performance",
            text: "UV-stable clear top coat delivering high gloss, chemical resistance, and slip performance.",
          },
          {
            name: "Epoxy Coating System",
            short: "Epoxy",
            role: "Wear and impact resistance",
            text: "Multi-layer high-performance epoxy with superior chemical, abrasion, and impact resistance.",
          },
          {
            name: "Primer Coat",
            short: "Primer",
            role: "Adhesion and sealing",
            text: "Penetrating primer engineered for maximum adhesion and substrate sealing.",
          },
          {
            name: "Reinforced Concrete Base",
            short: "Concrete",
            role: "Structure and crack control",
            text: "High-strength concrete slab with steel fibre reinforcement for structural integrity and crack control.",
          },
        ],
      },
      xcoat: {
        tag: "Up to 3× the wear resistance",
        image: "Cutaway of MONOFLOOR X-COAT: a deep, mirror-bright black coating over primer and existing concrete",
        layers: [
          {
            name: "Gloss Surface",
            short: "Surface",
            role: "Hygiene and easy cleaning",
            text: "A bright, hygienic surface that cleans easily. It renews heavy-traffic areas quickly.",
          },
          {
            name: "MONOFLOOR X-COAT",
            short: "X-COAT",
            role: "20 mg Taber abrasion value",
            text: "A specially formulated, new-generation, high-performance epoxy resin. Up to 3× the wear resistance of classic multilayer epoxy.",
          },
          {
            name: "Primer Coat",
            short: "Primer",
            role: "Decided during preparation",
            text: "The primer is chosen once the surface has been assessed. The coating bonds to the prepared floor.",
          },
          {
            name: "Existing Concrete Floor",
            short: "Concrete",
            role: "Assessment and preparation",
            text: "The worn floor is assessed first, then prepared. Application is timed around your operation.",
          },
        ],
      },
      polishing: {
        tag: "RINOL DRT Polish",
        image: "Cutaway of polished concrete: the same slab after each diamond step, under a clear chemical protection",
        layers: [
          {
            name: "Chemical Surface Protection",
            short: "Protection",
            role: "Stain and wear resistance",
            text: "The polished surface is chemically protected. The floor shines like glass and resists stains better.",
          },
          {
            name: "200# Polishing",
            short: "200#",
            role: "Third diamond step",
            text: "The finest diamond step. Over several passes the concrete becomes a bright surface that shows its stone.",
          },
          {
            name: "50# and 100# Grinding",
            short: "50–100#",
            role: "First two diamond steps",
            text: "Diamond abrasives take off the rough, dull or stained top over several passes.",
          },
          {
            name: "Concrete Base",
            short: "Concrete",
            role: "Preparation and curing",
            text: "Holes are filled and cracks stabilised. New concrete cures for at least 10–14 days before polishing.",
          },
        ],
      },
      concrete: {
        tag: "Dramix steel fibre reinforcement",
        image: "Cutaway of a concrete floor: underlay, steel fibre concrete, laser-screeded concrete and a trowelled surface",
        layers: [
          {
            name: "Power-Trowelled Surface",
            short: "Trowelled",
            role: "Dense, even finish",
            text: "Fresh concrete is finished with a ride-on power trowel. PERK surface hardener strengthens the top.",
          },
          {
            name: "Laser-Screeded Concrete",
            short: "Screeded",
            role: "Seamless and flat",
            text: "The Laser Screed places seamless concrete with high flatness.",
          },
          {
            name: "Steel Fibre Concrete",
            short: "Steel fibre",
            role: "Structure and crack control",
            text: "Reinforced with Dramix steel fibre or ADFIL synthetic fibre.",
          },
          {
            name: "Underlay",
            short: "Underlay",
            role: "Over a tested subbase",
            text: "Laid before the concrete, once the subbase has been tested and its level checked.",
          },
        ],
      },
    },
  },
  ar: {
    eyebrow: "تشريح النظام",
    title: "هندسة في كل طبقة.",
    lead: "أدر نظام الأرضية الصناعية وافحصه واختر طبقاته واحدة تلو الأخرى.",
    systemsLabel: "أنظمة الأرضيات",
    list: "طبقات الأرضية",
    viewer: "مقطع أرضية ثلاثي الأبعاد قابل للدوران. استخدم مفاتيح الأسهم للتدوير، وعلامتي الزائد والناقص للتكبير والتصغير.",
    hint: "اسحب للتدوير. اضغط مطولًا على طبقة لرفعها.",
    reset: "إعادة ضبط العرض",
    gap: "المسافة بين الطبقات",
    zoomIn: "تكبير",
    zoomOut: "تصغير",
    explode: "افصل الطبقات",
    assemble: "اجمع الطبقات",
    scale: "مقطع توضيحي، والسماكات ليست بمقياس حقيقي. يُحدَّد كل نظام حسب المشروع.",
    open: "اطّلع على هذا النظام",
    build: "شاهدها طبقة تلو الأخرى",
    systems: {
      coating: {
        tag: "إيبوكسي وبولي يوريثان RINOL",
        image: "مقطع في أرضية صناعية من أربع طبقات: خرسانة مسلحة وبرايمر وكسوة إيبوكسي وطبقة نهائية شفافة",
        layers: [
          {
            name: "الطبقة النهائية الواقية",
            short: "النهائية",
            role: "اللمعان ومقاومة الانزلاق",
            text: "طبقة نهائية شفافة ثابتة أمام الأشعة فوق البنفسجية، تمنح لمعاناً عالياً ومقاومة كيميائية وأداءً مانعاً للانزلاق.",
          },
          {
            name: "نظام كسوة الإيبوكسي",
            short: "الإيبوكسي",
            role: "مقاومة التآكل والصدمات",
            text: "إيبوكسي متعدد الطبقات عالي الأداء بمقاومة فائقة للمواد الكيميائية والتآكل والصدمات.",
          },
          {
            name: "طبقة البرايمر",
            short: "البرايمر",
            role: "التماسك وإغلاق السطح",
            text: "برايمر نافذ مصمم لتحقيق أقصى تماسك وإغلاق مسام السطح.",
          },
          {
            name: "قاعدة الخرسانة المسلحة",
            short: "الخرسانة",
            role: "التحمل والتحكم في التشققات",
            text: "بلاطة خرسانية عالية المقاومة ومسلحة بألياف فولاذية لسلامة الهيكل والتحكم في التشققات.",
          },
        ],
      },
      xcoat: {
        tag: "مقاومة تآكل حتى 3 أضعاف",
        image: "مقطع في كسوة MONOFLOOR X-COAT السوداء اللامعة فوق البرايمر والأرضية الخرسانية القائمة",
        layers: [
          {
            name: "السطح اللامع",
            short: "السطح",
            role: "النظافة وسهولة التنظيف",
            text: "سطح لامع وصحي وسهل التنظيف، يجدد المناطق كثيفة الحركة بسرعة.",
          },
          {
            name: "MONOFLOOR X-COAT",
            short: "X-COAT",
            role: "قيمة تآكل Taber تبلغ 20 ملغ",
            text: "راتنج إيبوكسي من الجيل الجديد بتركيبة خاصة وأداء عالٍ. مقاومة تآكل تصل إلى 3 أضعاف الإيبوكسي التقليدي متعدد الطبقات.",
          },
          {
            name: "طبقة البرايمر",
            short: "البرايمر",
            role: "يُحدَّد أثناء التحضير",
            text: "يُختار البرايمر بعد تقييم السطح، ثم تلتصق الكسوة بالأرضية المحضّرة.",
          },
          {
            name: "الأرضية الخرسانية القائمة",
            short: "الخرسانة",
            role: "التقييم والتحضير",
            text: "تُقيَّم الأرضية المتآكلة أولاً ثم تُحضَّر، ويُحدَّد موعد التنفيذ وفق خطة التشغيل لديكم.",
          },
        ],
      },
      polishing: {
        tag: "RINOL DRT Polish",
        image: "مقطع في خرسانة ملمّعة: البلاطة نفسها بعد كل خطوة ماسية تحت حماية كيميائية شفافة",
        layers: [
          {
            name: "الحماية الكيميائية للسطح",
            short: "الحماية",
            role: "مقاومة البقع والتآكل",
            text: "يُحمى السطح الملمّع كيميائياً، فتلمع الأرضية كالزجاج وتزداد مقاومتها للبقع.",
          },
          {
            name: "التلميع بدرجة 200#",
            short: "200#",
            role: "الخطوة الماسية الثالثة",
            text: "أنعم خطوة ماسية. بعد عدة تمريرات تصبح الخرسانة سطحاً لامعاً يُظهر أحجارها.",
          },
          {
            name: "الجلخ بدرجتي 50# و100#",
            short: "50–100#",
            role: "أول خطوتين ماسيتين",
            text: "تزيل الأقراص الماسية الطبقة العليا الخشنة أو الباهتة أو المتسخة على عدة تمريرات.",
          },
          {
            name: "القاعدة الخرسانية",
            short: "الخرسانة",
            role: "التحضير والمعالجة",
            text: "تُملأ الثقوب وتُثبَّت التشققات. تُعالَج الخرسانة الجديدة مدة 10 إلى 14 يوماً على الأقل قبل التلميع.",
          },
        ],
      },
      concrete: {
        tag: "تسليح بألياف Dramix الفولاذية",
        image: "مقطع في أرضية خرسانية: طبقة عازلة سفلية وخرسانة بألياف فولاذية وخرسانة مفرودة بالليزر وسطح مصقول",
        layers: [
          {
            name: "الصقل الميكانيكي",
            short: "الصقل",
            role: "سطح كثيف ومستوٍ",
            text: "تُصقل الخرسانة الطازجة ميكانيكياً بآلة الهليكوبتر، ويقوّي مصلّب السطح PERK الطبقة العليا.",
          },
          {
            name: "فرد الخرسانة بالليزر",
            short: "الفرد",
            role: "دون فواصل وباستواء عالٍ",
            text: "يفرد جهاز Laser Screed الخرسانة دون فواصل وباستواء عالٍ.",
          },
          {
            name: "خرسانة بألياف فولاذية",
            short: "الألياف",
            role: "التحمل والتحكم في التشققات",
            text: "يُستخدم في التسليح ألياف Dramix الفولاذية أو ألياف ADFIL الصناعية.",
          },
          {
            name: "الطبقة أسفل الخرسانة",
            short: "السفلية",
            role: "فوق تربة مختبرة",
            text: "تُفرش قبل صب الخرسانة، بعد اختبار طبقة الأساس وفحص منسوبها.",
          },
        ],
      },
    },
  },
};
