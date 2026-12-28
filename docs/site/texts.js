// Example texts for the demos. The Hindi and Urdu texts are samples that no translator has reviewed.
window.demoTexts = {
  purposes: [
    {
      id: "analytics",
      name: "Analytics",
      description: "We count visits to learn which pages need work.",
      dataItems: ["Pages you open", "Device type"],
      translations: {
        hi: {
          name: "विज़िट की गिनती",
          description: "हम विज़िट गिनते हैं ताकि पता चले कि किन पेजों को सुधारना है।",
          dataItems: ["आपके खोले हुए पेज", "डिवाइस का प्रकार"],
        },
        ur: {
          name: "وزٹ کی گنتی",
          description: "ہم وزٹ گنتے ہیں تاکہ معلوم ہو کہ کن صفحات کو بہتر کرنا ہے۔",
          dataItems: ["آپ کے کھولے ہوئے صفحات", "ڈیوائس کی قسم"],
        },
      },
    },
    {
      id: "marketing",
      name: "Marketing emails",
      description: "We send you one email a month about new products.",
      dataItems: ["Email address", "Name"],
      translations: {
        hi: {
          name: "प्रचार ईमेल",
          description: "हम आपको नए उत्पादों के बारे में महीने में एक ईमेल भेजते हैं।",
          dataItems: ["ईमेल पता", "नाम"],
        },
        ur: {
          name: "تشہیری ای میل",
          description: "ہم آپ کو نئی مصنوعات کے بارے میں مہینے میں ایک ای میل بھیجتے ہیں۔",
          dataItems: ["ای میل پتہ", "نام"],
        },
      },
    },
    {
      id: "suggestions",
      name: "Product suggestions",
      description: "We use your past orders to suggest products.",
      dataItems: ["Past orders", "Products you viewed"],
      translations: {
        hi: {
          name: "उत्पाद सुझाव",
          description: "हम आपके पुराने ऑर्डर देखकर उत्पाद सुझाते हैं।",
          dataItems: ["पुराने ऑर्डर", "आपके देखे हुए उत्पाद"],
        },
        ur: {
          name: "مصنوعات کی تجاویز",
          description: "ہم آپ کے پرانے آرڈر دیکھ کر مصنوعات تجویز کرتے ہیں۔",
          dataItems: ["پرانے آرڈر", "آپ کی دیکھی ہوئی مصنوعات"],
        },
      },
    },
    {
      id: "delivery",
      name: "Delivery",
      description: "We use your address to deliver what you ordered.",
      dataItems: ["Name", "Address"],
      withoutConsent: "Section 7(a)",
      translations: {
        hi: {
          name: "डिलीवरी",
          description: "आपका ऑर्डर पहुँचाने के लिए हम आपके पते का उपयोग करते हैं।",
          dataItems: ["नाम", "पता"],
        },
        ur: {
          name: "ڈیلیوری",
          description: "آپ کا آرڈر پہنچانے کے لیے ہم آپ کا پتہ استعمال کرتے ہیں۔",
          dataItems: ["نام", "پتہ"],
        },
      },
    },
  ],
  notice: {
    version: "demo-1",
    title: "Your privacy choices",
    summary: "This demo shop asks before it uses your data. You can say no.",
    rightsUrl: "#rights",
    complaintUrl: "#complaint",
    contact: "privacy@shop.example",
  },
  translations: {
    hi: {
      label: "हिन्दी",
      title: "आपकी निजता, आपकी पसंद",
      summary: "यह डेमो दुकान आपका डेटा इस्तेमाल करने से पहले पूछती है। आप मना कर सकते हैं।",
      messages: {
        acceptAll: "सब स्वीकार करें",
        rejectAll: "सब अस्वीकार करें",
        choose: "चुनें",
        save: "पसंद सहेजें",
        close: "बंद करें",
        launcher: "निजता की पसंद",
        preferencesTitle: "निजता की पसंद",
        dataItems: "व्यक्तिगत डेटा",
        alwaysOn: "सहमति पर निर्भर नहीं",
        rights: "अपने निजता अधिकारों का उपयोग करें",
        complaint: "डेटा संरक्षण बोर्ड से शिकायत करें",
        contact: "प्रश्न",
        language: "भाषा",
        withdrawInfo: "आप यहाँ कभी भी अपनी पसंद बदल या वापस ले सकते हैं।",
        saving: "आपकी पसंद सहेजी जा रही है",
        saveFailed: "आपकी पसंद सहेजी नहीं गई। कृपया फिर कोशिश करें।",
      },
    },
    ur: {
      label: "اردو",
      dir: "rtl",
      title: "آپ کی رازداری، آپ کی پسند",
      summary: "یہ ڈیمو دکان آپ کا ڈیٹا استعمال کرنے سے پہلے پوچھتی ہے۔ آپ منع کر سکتے ہیں۔",
      messages: {
        acceptAll: "سب قبول کریں",
        rejectAll: "سب مسترد کریں",
        choose: "منتخب کریں",
        save: "پسند محفوظ کریں",
        close: "بند کریں",
        launcher: "رازداری کی پسند",
        preferencesTitle: "رازداری کی پسند",
        dataItems: "ذاتی ڈیٹا",
        alwaysOn: "رضامندی پر منحصر نہیں",
        rights: "اپنے رازداری کے حقوق استعمال کریں",
        complaint: "ڈیٹا پروٹیکشن بورڈ سے شکایت کریں",
        contact: "سوالات",
        language: "زبان",
        withdrawInfo: "آپ یہاں کسی بھی وقت اپنی پسند بدل یا واپس لے سکتے ہیں۔",
        saving: "آپ کی پسند محفوظ ہو رہی ہے",
        saveFailed: "آپ کی پسند محفوظ نہیں ہوئی۔ براہ کرم دوبارہ کوشش کریں۔",
      },
    },
  },
};

/** The config a server would send, with only these purposes and languages. */
window.demoConfig = (purposeIds, languages = []) => {
  const pick = (all = {}) =>
    Object.fromEntries(languages.map((language) => [language, all[language]]));
  const { purposes, notice, translations } = window.demoTexts;
  const translated = languages.length > 0;
  return {
    purposes: purposes
      .filter(({ id }) => purposeIds.includes(id))
      .map(({ translations: own, ...purpose }) =>
        translated ? { ...purpose, translations: pick(own) } : purpose,
      ),
    notice: translated ? { ...notice, translations: pick(translations) } : notice,
  };
};
