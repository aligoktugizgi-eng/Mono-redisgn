import type { Locale } from "@/lib/routes";
import type { Entry } from "./types";

interface AboutText {
  title: string;
  lead: string;
  approach: { title: string; text: string; pillars: Entry[] };
  standard: Entry;
  discipline: { title: string; text: string; items: Entry[] };
  values: { title: string; text: string; names: string[]; vision: Entry; mission: Entry };
  family: { title: string; text: string; action: string };
}

/** Texts of /hakkimizda/ on monoblok.com.tr. */
export const about: Record<Locale, AboutText> = {
  tr: {
    title: "Hepimiz tek ve muhteşem bir zemindeyiz",
    lead: "Monoblok, Türkiye’nin lider endüstriyel zemin imalat firması olarak; dizayndan uygulamaya kadar tüm süreci aynı kalite disipliniyle yöneten proje ve saha uygulama ekibidir.",
    approach: {
      title: "Zemini tek bir yüzey değil, işletmenin çalışan sistemi olarak ele alırız",
      text: "Doğru endüstriyel zemin; kullanım amacı, trafik yükü, makine parkı, hijyen ihtiyacı, iklim koşulları, altyapı ve bakım stratejisi birlikte okunduğunda ortaya çıkar.",
      pillars: [
        ["Tasarım", "İhtiyaç ve saha koşullarına göre zemin sisteminin projelendirilmesi."],
        ["Bilgi", "Malzeme, uygulama ve operasyon tecrübesinin aynı karar sürecinde birleşmesi."],
        ["Tecrübe", "Farklı sektörlerde yüksek trafik, hijyen, yük ve süre baskısına cevap veren uygulamalar."],
      ],
    },
    standard: ["Tek standart", "Dizayn, imalat, uygulama ve test aynı ekipte."],
    discipline: {
      title: "Uygulama disiplinimiz",
      text: "Beton imalatı, kaplama, X-COAT, parlatma, zemin düzeltme, performans testleri ve bakım süreçleri; projenin kullanım amacı ve saha koşullarına göre birlikte planlanır.",
      items: [
        ["Yeni tesis", "Zemin sistemi baştan dizayn edilir."],
        ["Mevcut tesis", "Yenileme, güçlendirme ve operasyon sürekliliği planlanır."],
        ["Özel müdahale", "Malzeme, ölçüm veya özel müdahale gerektiren durumlarda doğru teknik uzmanlıkla birlikte ilerlenir."],
      ],
    },
    values: {
      title: "Değerlerimiz",
      text: "Bilinçli, sorumlu, saygılı ve verimli bir çalışma anlayışıyla projelerinize sağlam bir zemin hazırlıyoruz.",
      names: ["Bilinçli", "Sorumlu", "Saygılı", "Verimli"],
      vision: [
        "Vizyon",
        "Değişen dünyada trendler, beklentiler ve ihtiyaçlar değişirken; en doğru çözümü keşfedip en iyi hizmeti sunabilmek için kendimizi ve teknolojimizi sürekli geliştiriyoruz.",
      ],
      mission: [
        "Misyon",
        "“Fayda sağlamak” anlayışıyla ait olduğumuz zemine ve topluma karşı bilinçli, sorumlu, saygılı ve verimli olmak en önemli önceliğimizdir.",
      ],
    },
    family: {
      title: "Teknik ihtiyaçlara göre genişleyen uzmanlık",
      text: "Ürün sistemi, ölçüm, hassas düzeltme ve lokal onarım ihtiyaçları için ilgili teknik ekipler aynı proje bütünlüğü içinde devreye girer.",
      action: "Markalarımızı görün",
    },
  },
  en: {
    title: "We are all on one magnificent floor",
    lead: "Monoblok is Türkiye’s leading industrial flooring manufacturer: the project and field team that manages the entire process, from design to application, with the same quality discipline.",
    approach: {
      title: "We treat the floor not as a single surface but as the working system of the business",
      text: "The right industrial floor emerges when intended use, traffic load, machine paths, hygiene needs, climate conditions, substructure and maintenance strategy are read together.",
      pillars: [
        ["Design", "Engineering the floor system according to needs and site conditions."],
        ["Knowledge", "Material, application and operations experience combined in one decision process."],
        ["Experience", "Applications answering high traffic, hygiene, load and time pressure across different sectors."],
      ],
    },
    standard: ["One standard", "Design, production, application and testing in one team."],
    discipline: {
      title: "Our application discipline",
      text: "Concrete production, coating, X-COAT, polishing, floor levelling, performance testing and maintenance are planned together, according to the intended use and site conditions of the project.",
      items: [
        ["New facilities", "The floor system is designed from scratch."],
        ["Existing facilities", "Renovation, strengthening and operational continuity are planned."],
        ["Special cases", "Where material, measurement or special intervention is required, we proceed together with the right technical expertise."],
      ],
    },
    values: {
      title: "Our values",
      text: "With a conscious, responsible, respectful and efficient way of working, we lay solid ground for your projects.",
      names: ["Conscious", "Responsible", "Respectful", "Efficient"],
      vision: [
        "Vision",
        "As trends, expectations and needs shift in a changing world, we continuously develop ourselves and our technology to discover the most accurate solution and deliver the best service.",
      ],
      mission: [
        "Mission",
        "With a “creating value” mindset, being conscious, responsible, respectful and efficient toward the ground we belong to and toward society is our foremost priority.",
      ],
    },
    family: {
      title: "Expertise that expands with technical needs",
      text: "For product systems, measurement, precision correction and local repair, the relevant technical teams step in within the same project.",
      action: "See our brands",
    },
  },
  ar: {
    title: "كلنا على أرضية متينة رائعة",
    lead: "Monoblok هي الشركة الرائدة في تركيا لتصنيع الأرضيات الصناعية، وهي فريق المشروع والتطبيق الميداني الذي يدير العملية بأكملها من التصميم إلى التنفيذ بنفس انضباط الجودة.",
    approach: {
      title: "ننظر إلى الأرضية لا كسطح فحسب، بل كنظام تشغيلي للمنشأة",
      text: "تتحدد الأرضية الصناعية الصحيحة عند قراءة الاستخدام المقصود وحمل الحركة ومسارات الآلات ومتطلبات النظافة والظروف المناخية والبنية التحتية واستراتيجية الصيانة معاً.",
      pillars: [
        ["التصميم", "تصميم نظام الأرضية وفق الاحتياجات وظروف الموقع."],
        ["المعرفة", "الجمع بين خبرة المواد والتطبيق والتشغيل في عملية قرار واحدة."],
        ["الخبرة", "تطبيقات تستجيب لضغط الحركة الكثيفة والنظافة والحمل والوقت في قطاعات مختلفة."],
      ],
    },
    standard: ["معيار واحد", "التصميم والإنتاج والتنفيذ والاختبار في فريق واحد."],
    discipline: {
      title: "انضباطنا في التنفيذ",
      text: "يُخطَّط إنتاج الخرسانة والكسوة وX-COAT والتلميع وتسوية الأرضيات واختبارات الأداء وعمليات الصيانة معاً وفقاً للاستخدام المقصود وظروف الموقع.",
      items: [
        ["المنشآت الجديدة", "يُصمَّم نظام الأرضية من الصفر."],
        ["المنشآت القائمة", "يُخطَّط للتجديد والتقوية واستمرارية التشغيل."],
        ["الحالات الخاصة", "نمضي مع الخبرة التقنية الصحيحة في الحالات التي تتطلب مواد أو قياسات أو تدخلاً خاصاً."],
      ],
    },
    values: {
      title: "قيمنا",
      text: "بأسلوب عمل واعٍ ومسؤول ومحترم وفعّال، نُمهّد أرضية متينة لمشاريعكم.",
      names: ["واعٍ", "مسؤول", "محترم", "فعّال"],
      vision: [
        "الرؤية",
        "مع تغير الاتجاهات والتوقعات والاحتياجات في عالم متغير، نطور أنفسنا وتقنياتنا باستمرار لاكتشاف الحل الأدق وتقديم أفضل خدمة.",
      ],
      mission: [
        "الرسالة",
        "انطلاقاً من فكر «تقديم الفائدة»، فإن أولويتنا الأولى هي أن نكون واعين ومسؤولين ومحترمين وفعّالين تجاه الأرض التي ننتمي إليها وتجاه المجتمع.",
      ],
    },
    family: {
      title: "خبرة تتوسع مع الاحتياجات التقنية",
      text: "لاحتياجات نظام المنتج والقياس والتصحيح الدقيق والإصلاح الموضعي، تتدخل الفرق التقنية المختصة ضمن المشروع نفسه.",
      action: "تعرّف على علاماتنا",
    },
  },
};
