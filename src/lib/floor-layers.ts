import type { Locale } from "./routes";

/** From the surface down. */
export const layerIds = ["top", "body", "primer", "concrete", "reinforcement", "membrane", "subbase"] as const;
export type LayerId = (typeof layerIds)[number];

export interface FloorText {
  title: string;
  lead: string;
  list: string;
  viewer: string;
  hint: string;
  prompt: string;
  explode: string;
  assemble: string;
  scale: string;
  image: string;
  layers: Record<LayerId, { name: string; text: string }>;
}

export const floorText: Record<Locale, FloorText> = {
  tr: {
    title: "Zemin bir yüzey değil, bir sistemdir",
    lead: "Yüzeyde gördüğünüz performans, altındaki her katmanla başlar. Modeli çevirin, katmanları tek tek inceleyin.",
    list: "Zemin katmanları",
    viewer: "Döndürülebilir 3D zemin kesiti. Çevirmek için ok tuşlarını kullanın.",
    hint: "Çevirmek için sürükleyin",
    prompt: "Görevini okumak için bir katman seçin.",
    explode: "Katmanları ayır",
    assemble: "Katmanları birleştir",
    scale: "Kesit temsilidir, kalınlıklar ölçekli değildir. Her sistem projeye göre belirlenir.",
    image: "Alt temelden parlak son kata kadar yedi katmanı gösteren endüstriyel zemin kesiti",
    layers: {
      top: {
        name: "Son kat",
        text: "Trafiği, temizliği ve kimyasal teması karşılayan parlak reçine yüzey. MONOFLOOR X-COAT bu katmanda aşınma direncini artırır.",
      },
      body: {
        name: "Ana kaplama",
        text: "Kuvars agrega ile güçlendirilmiş reçine gövde. Kalınlık kazandırır, darbeyi dağıtır ve son kat için pürüzlü bir tutunma yüzeyi oluşturur.",
      },
      primer: {
        name: "Astar",
        text: "Hazırlanmış betonun gözeneklerine işleyen ince reçine. Yüzeyi kapatır ve kaplamayı betona bağlar.",
      },
      concrete: {
        name: "Taşıyıcı beton",
        text: "Raf, forklift ve makine yüklerini zemine yayan plak. Laser screed ile yerleştirilir, helikopter perdahıyla düzlenir.",
      },
      reinforcement: {
        name: "Donatı",
        text: "Kancalı çelik lifler ve gerektiğinde hasır donatı. Çatlağı kontrol eder, yükü kesit boyunca taşır ve derz sayısını azaltmaya yardımcı olur.",
      },
      membrane: {
        name: "Membran",
        text: "Beton ile alt temel arasındaki ayırıcı örtü. Zeminden gelen nemi sınırlar ve plağın kururken serbestçe hareket etmesini sağlar.",
      },
      subbase: {
        name: "Alt temel",
        text: "Sıkıştırılmış granüler tabaka. Taşıma gücü beton dökülmeden önce ölçülür, çünkü plak hesabı bu değerden başlar.",
      },
    },
  },
  en: {
    title: "A floor is not a surface, it is a system",
    lead: "The performance you see on top begins with every layer below it. Turn the model and inspect each layer.",
    list: "Floor layers",
    viewer: "Rotatable 3D floor section. Use the arrow keys to turn it.",
    hint: "Drag to rotate",
    prompt: "Select a layer to read what it does.",
    explode: "Separate layers",
    assemble: "Assemble layers",
    scale: "Illustrative section. Thicknesses are not to scale, and every system is specified per project.",
    image: "Cutaway of an industrial floor showing seven layers, from the subbase to the glossy top coat",
    layers: {
      top: {
        name: "Top coat",
        text: "The glossy resin surface that takes the traffic, cleaning and chemical contact. MONOFLOOR X-COAT raises abrasion resistance at this level.",
      },
      body: {
        name: "Body coat",
        text: "Resin filled with quartz aggregate. It builds thickness, spreads impact and leaves a textured key for the top coat.",
      },
      primer: {
        name: "Primer",
        text: "A thin resin that soaks into the pores of the prepared concrete. It seals the surface and bonds the coating to the slab.",
      },
      concrete: {
        name: "Structural concrete",
        text: "The slab that spreads rack, forklift and machine loads into the ground. It is placed by laser screed and finished by power trowel.",
      },
      reinforcement: {
        name: "Reinforcement",
        text: "Hooked steel fibres, with mesh where the design needs it. They control cracking, carry load across the section and help reduce joints.",
      },
      membrane: {
        name: "Membrane",
        text: "A separating sheet between slab and subbase. It limits ground moisture and lets the slab move freely as it dries.",
      },
      subbase: {
        name: "Subbase",
        text: "A compacted granular bed. Its bearing capacity is measured before the pour, because the slab design starts from that value.",
      },
    },
  },
  ar: {
    title: "الأرضية ليست سطحاً، بل نظام متكامل",
    lead: "الأداء الذي تراه على السطح يبدأ من كل طبقة تحته. أدر النموذج وافحص الطبقات واحدة تلو الأخرى.",
    list: "طبقات الأرضية",
    viewer: "مقطع أرضية ثلاثي الأبعاد قابل للدوران. استخدم مفاتيح الأسهم لتدويره.",
    hint: "اسحب للتدوير",
    prompt: "اختر طبقة لقراءة وظيفتها.",
    explode: "افصل الطبقات",
    assemble: "اجمع الطبقات",
    scale: "مقطع توضيحي، والسماكات ليست بمقياس حقيقي. يُحدَّد كل نظام حسب المشروع.",
    image: "مقطع في أرضية صناعية يوضح سبع طبقات من الطبقة التحتية إلى الطبقة النهائية اللامعة",
    layers: {
      top: {
        name: "الطبقة النهائية",
        text: "سطح راتنجي لامع يتحمل الحركة والتنظيف والمواد الكيميائية. يرفع MONOFLOOR X-COAT مقاومة التآكل في هذه الطبقة.",
      },
      body: {
        name: "طبقة الكسوة الأساسية",
        text: "راتنج معزز بركام الكوارتز. يمنح السماكة ويوزع الصدمات ويوفر سطحاً خشناً لتماسك الطبقة النهائية.",
      },
      primer: {
        name: "البرايمر",
        text: "راتنج رقيق يتغلغل في مسام الخرسانة المجهزة، فيغلق السطح ويربط الكسوة بالبلاطة.",
      },
      concrete: {
        name: "الخرسانة الإنشائية",
        text: "البلاطة التي توزع أحمال الأرفف والرافعات والآلات على التربة. تُفرد بالليزر وتُصقل بالمروحة الآلية.",
      },
      reinforcement: {
        name: "التسليح",
        text: "ألياف فولاذية ذات نهايات معقوفة، مع شبكة تسليح عند الحاجة. تتحكم في التشققات وتنقل الأحمال وتساعد على تقليل الفواصل.",
      },
      membrane: {
        name: "الغشاء العازل",
        text: "طبقة فاصلة بين البلاطة والطبقة التحتية. تحد من رطوبة التربة وتسمح للبلاطة بالحركة أثناء الجفاف.",
      },
      subbase: {
        name: "الطبقة التحتية",
        text: "طبقة حبيبية مدموكة. تُقاس قدرة تحملها قبل الصب لأن تصميم البلاطة يبدأ من هذه القيمة.",
      },
    },
  },
};
