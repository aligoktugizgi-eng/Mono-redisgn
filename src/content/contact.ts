import type { Locale } from "@/lib/routes";

export interface ContactText {
  title: string;
  lead: string;
  phone: string;
  email: string;
  address: string;
  form: {
    title: string;
    text: string;
    required: string;
    optional: string;
    name: string;
    email: string;
    phone: string;
    subject: string;
    details: string;
    detailsHint: string;
    consent: string;
    missing: string;
    badEmail: string;
    missingConsent: string;
    /** With a mail service connected. */
    send: string;
    sending: string;
    sent: string;
    sentHint: string;
    failed: string;
    /** Without one: the visitor's own mail program sends it. */
    prepare: string;
    prepareHint: string;
    prepared: string;
    preparedHint: string;
    openMail: string;
    copy: string;
    copied: string;
    copyFailed: string;
    edit: string;
    preview: string;
  };
  brief: {
    title: string;
    text: string;
    questions: { title: string; hint: string; options: string[] }[];
    size: string;
    where: string;
    unit: string;
  };
  /** The subject when the visitor comes from a project in the references. */
  like: string;
  place: { title: string; map: string; copy: string };
}

/** Texts of /iletisim/ on monoblok.com.tr. The options are the examples it gives for each of the four details. */
export const contactText: Record<Locale, ContactText> = {
  tr: {
    title: "İhtiyacınız olan zemini anlatın",
    lead: "Sahayı, kullanımı ve takvimi paylaşın. Teknik ekibimiz talebinizi inceleyip doğru sonraki adımla size dönsün.",
    phone: "Telefon",
    email: "E-posta",
    address: "Adres",
    form: {
      title: "Görüşmeyi başlatalım",
      text: "* ile işaretli alanlar zorunludur.",
      required: "zorunlu",
      optional: "isteğe bağlı",
      name: "Ad soyad",
      email: "E-posta",
      phone: "Telefon",
      subject: "Konu",
      details: "Proje detayı",
      detailsHint: "Seçtikleriniz mesaja kendiliğinden eklenir.",
      consent: "Paylaştığım bilgilerin bu talebe dönüş yapılması amacıyla işlenmesini kabul ediyorum.",
      missing: "Bu alanı doldurun.",
      badEmail: "E-posta adresini kontrol edin, örneğin ad@firma.com.",
      missingConsent: "Devam etmek için onay verin.",
      send: "Proje talebini gönder",
      sending: "Gönderiliyor",
      sent: "Talebiniz ulaştı.",
      sentHint: "Teknik ekibimiz inceleyip size dönecek.",
      failed: "Gönderilemedi. Talebinizi e-postayla iletebilir veya bizi arayabilirsiniz.",
      prepare: "E-postayı hazırla",
      prepareHint: "Bu form kendiliğinden göndermez. Talebinizi e-posta olarak hazırlar, siz gönderirsiniz.",
      prepared: "E-postanız hazır, henüz gönderilmedi.",
      preparedHint: "E-posta uygulamanızda açıp gönderin. Açılmazsa metni kopyalayıp info@monoblok.com.tr adresine yollayın.",
      openMail: "E-posta uygulamasında aç",
      copy: "Metni kopyala",
      copied: "Kopyalandı",
      copyFailed: "Kopyalanamadı, metni seçip kopyalayın",
      edit: "Düzenlemeye dön",
      preview: "Hazırlanan e-posta",
    },
    brief: {
      title: "Dört bilgi ilk incelemeyi hızlandırır",
      text: "Uyanları seçin; eksikler ilk görüşmede birlikte netleşir.",
      size: "Yaklaşık alan",
      where: "Lokasyon",
      unit: "m²",
      questions: [
        { title: "Alan", hint: "m², lokasyon, mevcut veya yeni zemin", options: ["Yeni zemin", "Mevcut zemin"] },
        { title: "Kullanım", hint: "Zeminde ne çalışacak?", options: ["Forklift", "VNA", "Üretim", "Hijyen", "Kimyasal temas", "Ağır yük"] },
        { title: "Durum", hint: "Bugünkü zeminde ne görüyorsunuz?", options: ["Çatlak", "Nem", "Tozuma", "Kaplama eskimesi", "Parlaklık kaybı", "Düzlemsizlik"] },
        { title: "Takvim", hint: "Ne zaman ve nasıl uygulanabilir?", options: ["Operasyon kesintisi mümkün", "Hafta sonu uygulama", "Teslim hedefi var"] },
      ],
    },
    like: "{name} benzeri bir zemin",
    place: { title: "Ofisimiz", map: "Google Haritalar’da aç", copy: "Adresi kopyala" },
  },
  en: {
    title: "Tell us about the floor you need",
    lead: "Share the site, use and timing. Our technical team will review the request and get back to you with the right next step.",
    phone: "Phone",
    email: "E-mail",
    address: "Address",
    form: {
      title: "Start the conversation",
      text: "Fields marked * are required.",
      required: "required",
      optional: "optional",
      name: "Name and surname",
      email: "E-mail",
      phone: "Phone",
      subject: "Subject",
      details: "Project details",
      detailsHint: "What you pick is added to the message by itself.",
      consent: "I agree that the information I share may be processed to respond to this request.",
      missing: "Please fill in this field.",
      badEmail: "Please check the e-mail address, for example name@company.com.",
      missingConsent: "Please agree to continue.",
      send: "Send project request",
      sending: "Sending",
      sent: "Your request has arrived.",
      sentHint: "Our technical team will review it and get back to you.",
      failed: "It could not be sent. Please send your request by e-mail, or call us.",
      prepare: "Prepare the e-mail",
      prepareHint: "This form does not send by itself. It prepares your request as an e-mail, and you send it.",
      prepared: "Your e-mail is ready. It has not been sent yet.",
      preparedHint: "Open it in your mail app and send it. If nothing opens, copy the text and mail it to info@monoblok.com.tr.",
      openMail: "Open in mail app",
      copy: "Copy the text",
      copied: "Copied",
      copyFailed: "Could not copy, please select the text",
      edit: "Back to editing",
      preview: "The prepared e-mail",
    },
    brief: {
      title: "Four details speed up the first review",
      text: "Pick what applies. Missing information can be clarified during the first call.",
      size: "Approximate area",
      where: "Location",
      unit: "m²",
      questions: [
        { title: "Area", hint: "m², location, existing or new floor", options: ["New floor", "Existing floor"] },
        { title: "Use", hint: "What will work on this floor?", options: ["Forklift", "VNA", "Production", "Hygiene", "Chemical contact", "Heavy load"] },
        { title: "Condition", hint: "What do you see on the floor today?", options: ["Cracks", "Moisture", "Dusting", "Coating wear", "Loss of gloss", "Unevenness"] },
        { title: "Schedule", hint: "When and how can work take place?", options: ["Operational downtime possible", "Weekend application", "Fixed delivery target"] },
      ],
    },
    like: "A floor like {name}",
    place: { title: "Our office", map: "Open in Google Maps", copy: "Copy the address" },
  },
  ar: {
    title: "أخبرنا عن الأرضية التي تحتاجها",
    lead: "شاركنا الموقع والاستخدام والتوقيت. سيراجع فريقنا التقني طلبك ويعود إليك بالخطوة التالية الصحيحة.",
    phone: "الهاتف",
    email: "البريد الإلكتروني",
    address: "العنوان",
    form: {
      title: "لنبدأ الحوار",
      text: "الحقول المميزة بـ * إلزامية.",
      required: "إلزامي",
      optional: "اختياري",
      name: "الاسم الكامل",
      email: "البريد الإلكتروني",
      phone: "الهاتف",
      subject: "الموضوع",
      details: "تفاصيل المشروع",
      detailsHint: "تُضاف اختياراتك إلى الرسالة تلقائياً.",
      consent: "أوافق على معالجة المعلومات التي أشاركها للرد على هذا الطلب.",
      missing: "يرجى ملء هذا الحقل.",
      badEmail: "يرجى التحقق من البريد الإلكتروني، مثل name@company.com.",
      missingConsent: "يرجى الموافقة للمتابعة.",
      send: "إرسال طلب المشروع",
      sending: "جارٍ الإرسال",
      sent: "وصل طلبك.",
      sentHint: "سيراجعه فريقنا التقني ويعود إليك.",
      failed: "تعذّر الإرسال. يرجى إرسال طلبك بالبريد الإلكتروني أو الاتصال بنا.",
      prepare: "جهّز الرسالة",
      prepareHint: "لا يرسل هذا النموذج تلقائياً، بل يجهّز طلبك كرسالة بريد إلكتروني وأنت ترسلها.",
      prepared: "رسالتك جاهزة ولم تُرسل بعد.",
      preparedHint: "افتحها في تطبيق البريد وأرسلها. وإن لم يُفتح شيء فانسخ النص وأرسله إلى info@monoblok.com.tr.",
      openMail: "افتح في تطبيق البريد",
      copy: "انسخ النص",
      copied: "تم النسخ",
      copyFailed: "تعذّر النسخ، يرجى تحديد النص",
      edit: "العودة إلى التعديل",
      preview: "الرسالة المجهزة",
    },
    brief: {
      title: "أربعة تفاصيل تسرّع المراجعة الأولى",
      text: "اختر ما ينطبق، ويمكن توضيح ما ينقص خلال المكالمة الأولى.",
      size: "المساحة التقريبية",
      where: "الموقع",
      unit: "م²",
      questions: [
        { title: "المساحة", hint: "م²، الموقع، أرضية جديدة أو قائمة", options: ["أرضية جديدة", "أرضية قائمة"] },
        { title: "الاستخدام", hint: "ما الذي سيعمل على هذه الأرضية؟", options: ["رافعة شوكية", "VNA", "إنتاج", "نظافة", "تلامس كيميائي", "حمل ثقيل"] },
        { title: "الحالة", hint: "ما الذي تلاحظه على الأرضية اليوم؟", options: ["شقوق", "رطوبة", "تغبّر", "تقادم الكسوة", "فقدان اللمعان", "عدم استواء"] },
        { title: "الجدول الزمني", hint: "متى وكيف يمكن التنفيذ؟", options: ["يمكن إيقاف التشغيل", "تنفيذ في عطلة نهاية الأسبوع", "موعد تسليم محدد"] },
      ],
    },
    like: "أرضية شبيهة بـ {name}",
    place: { title: "مكتبنا", map: "افتح في خرائط Google", copy: "انسخ العنوان" },
  },
};
