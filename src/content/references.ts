import type { Locale } from "@/lib/routes";

export interface ReferencesText {
  title: string;
  lead: string;
  figures: { listed: string; completed: string; ongoing: string };
  featured: { title: string; hint: string };
  plan: {
    title: string;
    text: string;
    /** Shown once the plan can be touched. */
    hint: string;
    surface: string;
    back: string;
  };
  list: {
    title: string;
    search: string;
    searchHint: string;
    category: string;
    allCategories: string;
    city: string;
    allCities: string;
    work: string;
    anyWork: string;
    status: string;
    anyStatus: string;
    completed: string;
    ongoing: string;
    sort: string;
    byNumber: string;
    byArea: string;
    byName: string;
    /** {n} is the number of entries found. */
    found: string;
    reset: string;
    none: string;
    noneHint: string;
    more: string;
    open: string;
  };
  sheet: {
    close: string;
    previous: string;
    next: string;
    place: string;
    area: string;
    noArea: string;
    kind: string;
    status: string;
    system: string;
    entry: string;
    scale: string;
    /** {m} is the side of a square of that area. */
    square: string;
    /** {n} is a count of football pitches. */
    pitches: string;
    similar: string;
    ask: string;
    parts: string;
  };
}

/** Pictured on the home page of monoblok.com.tr. Entries are the numbers in the list, the first one stands for the project. */
export const featured: { photo: string; name: Record<Locale, string>; entries: number[] }[] = [
  {
    photo: "istanbul-airport",
    name: { tr: "İstanbul Yeni Havalimanı", en: "Istanbul New Airport", ar: "مطار إسطنبول الجديد" },
    entries: [138, 139, 140, 141, 142, 143, 144, 145, 146, 148, 149, 150, 63, 64],
  },
  { photo: "akasya", name: { tr: "Akasya AVM", en: "Akasya Mall", ar: "أكاسيا مول" }, entries: [346] },
  { photo: "hayat-kimya", name: { tr: "Hayat Kimya", en: "Hayat Kimya", ar: "Hayat Kimya" }, entries: [172] },
  { photo: "turkish-cargo", name: { tr: "Turkish Cargo", en: "Turkish Cargo", ar: "Turkish Cargo" }, entries: [209, 139] },
  { photo: "bosphorus-bridge", name: { tr: "İstanbul Boğaz Köprüsü", en: "Istanbul Bosphorus Bridge", ar: "جسر البوسفور في إسطنبول" }, entries: [] },
];

/** Texts of /referanslarimiz/ on monoblok.com.tr, and the words of the search. */
export const referencesText: Record<Locale, ReferencesText> = {
  tr: {
    title: "Uygulama deneyimimizi proje proje inceleyin",
    lead: "Lojistik, havacılık, üretim ve altyapıda hayata geçirdiğimiz her proje tek yerde.",
    figures: { listed: "listelenen proje", completed: "tamamlanan", ongoing: "devam eden" },
    featured: { title: "Öne çıkan projeler", hint: "Yana kaydırın" },
    plan: {
      title: "Bütün zeminler, tek planda",
      text: "Her plak listedeki bir proje. Büyüklüğü, listede yazan alanıyla orantılı.",
      hint: "Zeminde bir alan türü seçin, sonra bir plağa dokunup projesini açın.",
      surface: "Bütün zeminlerin 3B planı. Sürükleyerek veya ok tuşlarıyla çevirin.",
      back: "Bütün plan",
    },
    list: {
      title: "Tüm referanslarımız",
      search: "Proje ara",
      searchHint: "Proje, şehir veya ilçe",
      category: "Alan türü",
      allCategories: "Tüm türler",
      city: "Şehir",
      allCities: "Tüm şehirler",
      work: "Kayıtlı uygulama",
      anyWork: "Tüm uygulamalar",
      status: "Teslim aşaması",
      anyStatus: "Tüm aşamalar",
      completed: "Tamamlandı",
      ongoing: "Devam ediyor",
      sort: "Sıralama",
      byNumber: "Liste sırası",
      byArea: "Alana göre",
      byName: "Ada göre",
      found: "{n} proje",
      reset: "Filtreleri temizle",
      none: "Bu aramaya uyan proje yok.",
      noneHint: "Daha kısa bir kelime deneyin veya filtreleri temizleyin.",
      more: "Daha fazla göster",
      open: "Projeyi aç",
    },
    sheet: {
      close: "Kapat",
      previous: "Önceki proje",
      next: "Sonraki proje",
      place: "Yer",
      area: "Alan",
      noArea: "Listede belirtilmemiş",
      kind: "Alan türü",
      status: "Teslim aşaması",
      system: "Kayıtlı uygulama",
      entry: "Liste numarası",
      scale: "Ölçekli zemin",
      square: "Kare olsaydı bir kenarı yaklaşık {m} m olurdu.",
      pitches: "Yaklaşık {n} futbol sahası",
      similar: "Aynı türden projeler",
      ask: "Benzer bir proje için görüşelim",
      parts: "Bu projedeki kayıtlar",
    },
  },
  en: {
    title: "Explore our applied experience, project by project",
    lead: "Every project we have delivered across logistics, aviation, manufacturing and infrastructure, in one place.",
    figures: { listed: "projects listed", completed: "completed", ongoing: "ongoing" },
    featured: { title: "Selected projects", hint: "Swipe sideways" },
    plan: {
      title: "Every floor, on one plan",
      text: "Each slab is one project in the list, as large as the area given there.",
      hint: "Pick a kind of site on the floor, then tap a slab to open its project.",
      surface: "3D plan of all floors. Drag it or use the arrow keys to turn it.",
      back: "Whole plan",
    },
    list: {
      title: "All our references",
      search: "Search projects",
      searchHint: "Project, city or district",
      category: "Kind of site",
      allCategories: "All kinds",
      city: "City",
      allCities: "All cities",
      work: "Work recorded",
      anyWork: "Any work",
      status: "Delivery stage",
      anyStatus: "All stages",
      completed: "Completed",
      ongoing: "Ongoing",
      sort: "Order",
      byNumber: "As listed",
      byArea: "By area",
      byName: "By name",
      found: "{n} projects",
      reset: "Clear filters",
      none: "No project matches this search.",
      noneHint: "Try a shorter word, or clear the filters.",
      more: "Show more",
      open: "Open project",
    },
    sheet: {
      close: "Close",
      previous: "Previous project",
      next: "Next project",
      place: "Place",
      area: "Area",
      noArea: "Not given in the list",
      kind: "Kind of site",
      status: "Delivery stage",
      system: "Work recorded",
      entry: "Number in the list",
      scale: "The floor to scale",
      square: "Laid out as a square, one side would be about {m} m.",
      pitches: "About {n} football pitches",
      similar: "More of this kind",
      ask: "Talk to us about a similar project",
      parts: "Entries for this project",
    },
  },
  ar: {
    title: "استكشف خبرتنا التطبيقية مشروعاً تلو الآخر",
    lead: "كل مشروع أنجزناه في الخدمات اللوجستية والطيران والتصنيع والبنية التحتية، في مكان واحد.",
    figures: { listed: "مشروعاً مدرجاً", completed: "مكتملاً", ongoing: "قيد التنفيذ" },
    featured: { title: "مشاريع مختارة", hint: "اسحب جانباً" },
    plan: {
      title: "كل الأرضيات على مخطط واحد",
      text: "كل بلاطة مشروع في القائمة، وحجمها بحسب المساحة المذكورة فيها.",
      hint: "اختر نوع الموقع على الأرضية، ثم المس بلاطة لفتح مشروعها.",
      surface: "مخطط ثلاثي الأبعاد لجميع الأرضيات. اسحبه أو استخدم مفاتيح الأسهم لتدويره.",
      back: "المخطط كاملاً",
    },
    list: {
      title: "جميع مراجعنا",
      search: "ابحث في المشاريع",
      searchHint: "المشروع أو المدينة أو الحي",
      category: "نوع الموقع",
      allCategories: "جميع الأنواع",
      city: "المدينة",
      allCities: "جميع المدن",
      work: "العمل المسجل",
      anyWork: "جميع الأعمال",
      status: "مرحلة التسليم",
      anyStatus: "جميع المراحل",
      completed: "مكتمل",
      ongoing: "قيد التنفيذ",
      sort: "الترتيب",
      byNumber: "ترتيب القائمة",
      byArea: "حسب المساحة",
      byName: "حسب الاسم",
      found: "{n} مشروعاً",
      reset: "مسح عوامل التصفية",
      none: "لا يوجد مشروع يطابق هذا البحث.",
      noneHint: "جرّب كلمة أقصر أو امسح عوامل التصفية.",
      more: "عرض المزيد",
      open: "افتح المشروع",
    },
    sheet: {
      close: "إغلاق",
      previous: "المشروع السابق",
      next: "المشروع التالي",
      place: "المكان",
      area: "المساحة",
      noArea: "غير مذكورة في القائمة",
      kind: "نوع الموقع",
      status: "مرحلة التسليم",
      system: "العمل المسجل",
      entry: "الرقم في القائمة",
      scale: "الأرضية بالمقياس",
      square: "لو كانت مربعة لكان طول ضلعها نحو {m} م.",
      pitches: "نحو {n} ملعب كرة قدم",
      similar: "مشاريع من النوع نفسه",
      ask: "تحدث إلينا عن مشروع مشابه",
      parts: "سجلات هذا المشروع",
    },
  },
};
