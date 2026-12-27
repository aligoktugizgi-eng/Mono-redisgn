import type { ExpertiseKey, Locale, RouteKey } from "./routes";

export interface Dictionary {
  dir: "ltr" | "rtl";
  meta: { title: string; description: string };
  routes: Record<RouteKey, string>;
  expertise: Record<ExpertiseKey, string>;
  nav: {
    label: string;
    skip: string;
    open: string;
    close: string;
    menu: string;
    language: string;
    submenu: string;
    all: string;
    systems: string;
    services: string;
  };
  hero: { title: string; lead: string; primary: string; secondary: string };
  figures: { value: string; label: string }[];
  cta: { title: string; lead: string; action: string };
  footer: { about: string; corporate: string; brands: string; address: string[]; map: string };
  range: { lead: string; more: string };
  notFound: { title: string; lead: string; back: string };
}

const tr: Dictionary = {
  dir: "ltr",
  meta: {
    title: "Monoblok | Endüstriyel Zemin Mühendisliği",
    description:
      "Dizayndan saha performansına uçtan uca endüstriyel zemin çözümleri. 29+ yıl deneyim, 30M+ m² uygulama.",
  },
  routes: {
    home: "Ana Sayfa",
    about: "Hakkımızda",
    monodizayn: "MonoDizayn",
    expertise: "Uzmanlıklarımız",
    references: "Referanslarımız",
    distributors: "Distribütörlüklerimiz",
    brands: "Markalarımız",
    contact: "İletişim",
    concrete: "Zemin Beton İmalatı",
    coating: "Endüstriyel Kaplama",
    xcoat: "MONOFLOOR X-COAT",
    polishing: "Beton Zemin Parlatma",
    levelling: "Zemin Düzeltme",
    testing: "Performans Testleri",
    maintenance: "Bakım ve Onarım",
  },
  expertise: {
    concrete: "Laser screed ile eksiz ve yüksek düzlemsellikte beton zemin.",
    coating: "İki bileşenli reçine sistemleriyle kimyasala ve yüke dayanım.",
    xcoat: "Aşınma direnci artırılmış, yüksek performanslı epoksi kaplama.",
    polishing: "Elmas aşındırıcılarla parlatma ve kimyasal yüzey koruması.",
    levelling: "VNA ve yüksek raflı depolarda lazer kot düzeltme.",
    testing: "DIN, ASTM ve TR34 standartlarına göre saha ölçümleri.",
    maintenance: "Operasyonu durdurmadan, bölüm bölüm yenileme.",
  },
  nav: {
    label: "Ana menü",
    skip: "İçeriğe geç",
    open: "Menüyü aç",
    close: "Menüyü kapat",
    menu: "Menü",
    language: "Dil",
    submenu: "Uzmanlık listesini göster",
    all: "Tüm uzmanlıklar",
    systems: "Ürünler ve zemin sistemleri",
    services: "Hizmetler",
  },
  hero: {
    title: "Her başarının sağlam bir zemini vardır",
    lead: "Kalemden malaya, tek ve bütünleşik bir süreç: zemin dizaynı, beton imalatı, kaplama, düzeltme ve performans testi.",
    primary: "Teknik görüşme al",
    secondary: "Uzmanlıklarımız",
  },
  figures: [
    { value: "29+", label: "yıl deneyim" },
    { value: "30M+ m²", label: "endüstriyel zemin uygulaması" },
    { value: "500+", label: "proje referansı" },
  ],
  cta: {
    title: "Projenizin zeminini birlikte tasarlayalım",
    lead: "Yük, trafik ve tolerans ihtiyacınızı paylaşın. Doğru zemin sistemini uygulamadan önce netleştirelim.",
    action: "Teknik görüşme al",
  },
  footer: {
    about:
      "Monoblok; 29+ yıl deneyim ve 30M+ m² endüstriyel zemin uygulamasıyla dizayndan saha performansına uçtan uca çözüm üretir.",
    corporate: "Kurumsal",
    brands: "Markalarımız",
    address: ["Atatürk Mah. Ataşehir Bulvarı", "Gardenya Plaza 7/1 Kat: 22 Daire: 132", "Ataşehir / İstanbul"],
    map: "Haritada aç",
  },
  range: { lead: "Betondan yüzeye dört zemin sistemi. Birinden diğerine geçmek için kaydırın.", more: "Zeminin ömrü boyunca" },
  notFound: { title: "Sayfa bulunamadı", lead: "Aradığınız sayfa taşınmış veya kaldırılmış olabilir.", back: "Ana sayfaya dön" },
};

const en: Dictionary = {
  dir: "ltr",
  meta: {
    title: "Monoblok | Industrial Floor Engineering",
    description:
      "End-to-end industrial flooring, from design to field performance. 29+ years of experience, 30M+ m² delivered.",
  },
  routes: {
    home: "Home",
    about: "About",
    monodizayn: "MonoDizayn",
    expertise: "Expertise",
    references: "References",
    distributors: "Distributors",
    brands: "Brands",
    contact: "Contact",
    concrete: "Floor Concrete",
    coating: "Industrial Coating",
    xcoat: "MONOFLOOR X-COAT",
    polishing: "Concrete Polishing",
    levelling: "Floor Levelling",
    testing: "Performance Testing",
    maintenance: "Maintenance & Repair",
  },
  expertise: {
    concrete: "Laser-screeded, seamless concrete with high flatness.",
    coating: "Two-component resin systems that resist chemicals and load.",
    xcoat: "High-performance epoxy coating with raised abrasion resistance.",
    polishing: "Diamond grinding and polishing with chemical surface protection.",
    levelling: "Laser-guided correction for VNA aisles and high-bay warehouses.",
    testing: "Field measurement to DIN, ASTM and TR34 standards.",
    maintenance: "Section-by-section renewal while operations continue.",
  },
  nav: {
    label: "Main menu",
    skip: "Skip to content",
    open: "Open menu",
    close: "Close menu",
    menu: "Menu",
    language: "Language",
    submenu: "Show expertise list",
    all: "All expertise",
    systems: "Products and floor systems",
    services: "Services",
  },
  hero: {
    title: "Every success stands on solid ground",
    lead: "From pencil to trowel, one integrated process: floor design, concrete, coating, levelling and performance testing.",
    primary: "Request a technical meeting",
    secondary: "Our expertise",
  },
  figures: [
    { value: "29+", label: "years of experience" },
    { value: "30M+ m²", label: "of industrial flooring delivered" },
    { value: "500+", label: "project references" },
  ],
  cta: {
    title: "Let's design your project's floor together",
    lead: "Share your load, traffic and tolerance needs. We settle the right floor system before work starts on site.",
    action: "Request a technical meeting",
  },
  footer: {
    about:
      "Monoblok delivers industrial floors end to end, from design to field performance, with 29+ years of experience and 30M+ m² completed.",
    corporate: "Corporate",
    brands: "Our brands",
    address: ["Atatürk Mah. Ataşehir Bulvarı", "Gardenya Plaza 7/1 Floor: 22 Suite: 132", "Ataşehir / İstanbul"],
    map: "Open in Maps",
  },
  range: { lead: "Four floor systems, from the concrete up. Scroll to go from one to the next.", more: "For the whole life of the floor" },
  notFound: { title: "Page not found", lead: "The page may have moved or been removed.", back: "Back to home" },
};

const ar: Dictionary = {
  dir: "rtl",
  meta: {
    title: "Monoblok | هندسة الأرضيات الصناعية",
    description: "حلول متكاملة للأرضيات الصناعية، من التصميم إلى الأداء الميداني. خبرة تتجاوز 29 عاماً وأكثر من 30 مليون م² منفذة.",
  },
  routes: {
    home: "الرئيسية",
    about: "من نحن",
    monodizayn: "مونو ديزاين",
    expertise: "خبراتنا",
    references: "مشاريعنا",
    distributors: "وكالاتنا",
    brands: "علاماتنا",
    contact: "اتصل بنا",
    concrete: "صب أرضيات الخرسانة",
    coating: "كسوة صناعية",
    xcoat: "MONOFLOOR X-COAT",
    polishing: "تلميع أرضيات الخرسانة",
    levelling: "تسوية الأرضيات",
    testing: "اختبارات الأداء",
    maintenance: "الصيانة والترميم",
  },
  expertise: {
    concrete: "خرسانة دون فواصل وباستواء عالٍ بتقنية الفرد بالليزر.",
    coating: "أنظمة راتنج ثنائية المكونات تقاوم المواد الكيميائية والأحمال.",
    xcoat: "كسوة إيبوكسي عالية الأداء بمقاومة معززة للتآكل.",
    polishing: "جلخ وتلميع بأقراص ماسية مع حماية كيميائية للسطح.",
    levelling: "تصحيح بالليزر لممرات VNA والمستودعات ذات الأرفف العالية.",
    testing: "قياسات ميدانية وفق معايير DIN وASTM وTR34.",
    maintenance: "تجديد على مراحل دون إيقاف التشغيل.",
  },
  nav: {
    label: "القائمة الرئيسية",
    skip: "انتقل إلى المحتوى",
    open: "افتح القائمة",
    close: "أغلق القائمة",
    menu: "القائمة",
    language: "اللغة",
    submenu: "عرض قائمة الخبرات",
    all: "جميع الخبرات",
    systems: "المنتجات وأنظمة الأرضيات",
    services: "الخدمات",
  },
  hero: {
    title: "كل نجاح يقف على أساس متين",
    lead: "من القلم إلى الملاط، عملية متكاملة واحدة: تصميم الأرضية وصب الخرسانة والكسوة والتسوية واختبار الأداء.",
    primary: "اطلب اجتماعاً فنياً",
    secondary: "خبراتنا",
  },
  figures: [
    { value: "+29", label: "عاماً من الخبرة" },
    { value: "+30 مليون م²", label: "من الأرضيات الصناعية المنفذة" },
    { value: "+500", label: "مشروع مرجعي" },
  ],
  cta: {
    title: "لنصمم أرضية مشروعك معاً",
    lead: "شاركنا متطلبات الأحمال والحركة والتفاوت المسموح، لنحدد نظام الأرضية المناسب قبل بدء التنفيذ.",
    action: "اطلب اجتماعاً فنياً",
  },
  footer: {
    about: "تقدم Monoblok حلولاً متكاملة للأرضيات الصناعية من التصميم إلى الأداء الميداني، بخبرة تتجاوز 29 عاماً وأكثر من 30 مليون م² منفذة.",
    corporate: "الشركة",
    brands: "علاماتنا التجارية",
    address: ["حي أتاتورك، جادة أتاشهير", "Gardenya Plaza 7/1، الطابق 22، مكتب 132", "أتاشهير / إسطنبول"],
    map: "افتح في الخرائط",
  },
  range: { lead: "أربعة أنظمة أرضيات من الخرسانة إلى السطح. مرّر للانتقال من نظام إلى آخر.", more: "طوال عمر الأرضية" },
  notFound: { title: "الصفحة غير موجودة", lead: "ربما نُقلت الصفحة أو أُزيلت.", back: "العودة إلى الرئيسية" },
};

export const dictionaries: Record<Locale, Dictionary> = { tr, en, ar };
