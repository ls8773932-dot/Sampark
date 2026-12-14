export const LANGUAGES = [
  { code: "hi", name: "हिन्दी", nativeName: "हिन्दी" },
  { code: "as", name: "Assamese", nativeName: "অসমীয়া" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা" },
  { code: "brx", name: "Bodo", nativeName: "बर’" },
  { code: "doi", name: "Dogri", nativeName: "डोगरी" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  { code: "ks", name: "Kashmiri", nativeName: "कॉशुर" },
  { code: "kok", name: "Konkani", nativeName: "कोंकणी" },
  { code: "mai", name: "Maithili", nativeName: "मैथिली" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം" },
  { code: "mni", name: "Manipuri", nativeName: "মেইতেইলোন্" },
  { code: "mr", name: "Marathi", nativeName: "मराठी" },
  { code: "ne", name: "Nepali", nativeName: "नेपाली" },
  { code: "or", name: "Odia", nativeName: "ଓଡ଼ିଆ" },
  { code: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ" },
  { code: "sa", name: "Sanskrit", nativeName: "संस्कृतम्" },
  { code: "sat", name: "Santali", nativeName: "ᱥᱟᱱᱛᱟᱲᱤ" },
  { code: "sd", name: "Sindhi", nativeName: "سنڌي" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు" },
  { code: "ur", name: "Urdu", nativeName: "اردو" },
  { code: "en", name: "English", nativeName: "English" }
] as const;

export type LanguageCode = typeof LANGUAGES[number]["code"];
export type TranslationKey = "chats" | "updates" | "communities" | "calls" | "signOut" | "language" | "cancel" | "group" | "namaste" | "chooseLanguage";

const translations: Record<LanguageCode, Record<TranslationKey, string>> = {
  hi: { chats: "चैट", updates: "अपडेट", communities: "समुदाय", calls: "कॉल", signOut: "लॉग आउट", language: "भाषा", cancel: "रद्द करें", group: "ग्रुप", namaste: "नमस्ते", chooseLanguage: "भाषा चुनें" },
  as: { chats: "কথোপকথন", updates: "আপডেট", communities: "সমূহ", calls: "কল", signOut: "ছাইন আউট", language: "ভাষা", cancel: "বাতিল", group: "গোট", namaste: "নমস্কাৰ", chooseLanguage: "ভাষা বাছনি কৰক" },
  bn: { chats: "চ্যাট", updates: "আপডেট", communities: "কমিউনিটি", calls: "কল", signOut: "সাইন আউট", language: "ভাষা", cancel: "বাতিল", group: "গ্রুপ", namaste: "নমস্কার", chooseLanguage: "ভাষা বেছে নিন" },
  brx: { chats: "Chat", updates: "अपडेट", communities: "समाज", calls: "कल", signOut: "Sign out", language: "राव", cancel: "बातिल", group: "दल", namaste: "नमस्कार", chooseLanguage: "राव सायख" },
  doi: { chats: "चैट", updates: "अपडेट", communities: "समुदाय", calls: "कॉल", signOut: "लॉग आउट", language: "भाशा", cancel: "रद्द", group: "ग्रुप", namaste: "नमस्कार", chooseLanguage: "भाशा चुनो" },
  gu: { chats: "ચેટ", updates: "અપડેટ", communities: "સમુદાયો", calls: "કૉલ", signOut: "સાઇન આઉટ", language: "ભાષા", cancel: "રદ કરો", group: "જૂથ", namaste: "નમસ્તે", chooseLanguage: "ભાષા પસંદ કરો" },
  kn: { chats: "ಚಾಟ್‌ಗಳು", updates: "ಅಪ್‌ಡೇಟ್‌ಗಳು", communities: "ಸಮುದಾಯಗಳು", calls: "ಕರೆಗಳು", signOut: "ಲಾಗ್ ಔಟ್", language: "ಭಾಷೆ", cancel: "ರದ್ದುಮಾಡಿ", group: "ಗುಂಪು", namaste: "ನಮಸ್ಕಾರ", chooseLanguage: "ಭಾಷೆ ಆಯ್ಕೆಮಾಡಿ" },
  ks: { chats: "چیٹ", updates: "اپڈیٹ", communities: "کمیونٹی", calls: "کال", signOut: "لاگ آؤٹ", language: "زبان", cancel: "منسوخ", group: "گروپ", namaste: "آداب", chooseLanguage: "زبان چنٛیو" },
  kok: { chats: "गप्पा", updates: "अपडेट", communities: "समुदाय", calls: "कॉल", signOut: "लॉग आउट", language: "भास", cancel: "रद्द", group: "गट", namaste: "नमस्कार", chooseLanguage: "भास निवडात" },
  mai: { chats: "गपशप", updates: "अपडेट", communities: "समुदाय", calls: "कॉल", signOut: "लॉग आउट", language: "भाषा", cancel: "रद्द करू", group: "समूह", namaste: "प्रणाम", chooseLanguage: "भाषा चुनू" },
  ml: { chats: "ചാറ്റുകൾ", updates: "അപ്‌ഡേറ്റുകൾ", communities: "കമ്മ്യൂണിറ്റികൾ", calls: "കോളുകൾ", signOut: "സൈൻ ഔട്ട്", language: "ഭാഷ", cancel: "റദ്ദാക്കുക", group: "ഗ്രൂപ്പ്", namaste: "നമസ്കാരം", chooseLanguage: "ഭാഷ തിരഞ്ഞെടുക്കുക" },
  mni: { chats: "ꯆꯥꯠ", updates: "ꯑꯄꯗꯦꯠ", communities: "ꯀꯃꯨꯅꯤꯇꯤ", calls: "ꯀꯜ", signOut: "ꯂꯣꯒ ꯑꯥꯎꯠ", language: "ꯂꯣꯟ", cancel: "ꯀꯦꯟꯁꯦꯜ", group: "ꯒ꯭ꯔꯨꯞ", namaste: "ꯈꯨꯔꯨꯝꯖꯔꯤ", chooseLanguage: "ꯂꯣꯟ ꯈꯟꯕ" },
  mr: { chats: "चॅट्स", updates: "अपडेट्स", communities: "समुदाय", calls: "कॉल्स", signOut: "बाहेर पडा", language: "भाषा", cancel: "रद्द करा", group: "गट", namaste: "नमस्कार", chooseLanguage: "भाषा निवडा" },
  ne: { chats: "च्याट", updates: "अपडेट", communities: "समुदाय", calls: "कल", signOut: "साइन आउट", language: "भाषा", cancel: "रद्द गर्नुहोस्", group: "समूह", namaste: "नमस्कार", chooseLanguage: "भाषा छान्नुहोस्" },
  or: { chats: "ଚାଟ୍", updates: "ଅପଡେଟ୍", communities: "ସମୁଦାୟ", calls: "କଲ୍", signOut: "ସାଇନ୍ ଆଉଟ୍", language: "ଭାଷା", cancel: "ବାତିଲ୍", group: "ଗ୍ରୁପ୍", namaste: "ନମସ୍କାର", chooseLanguage: "ଭାଷା ବାଛନ୍ତୁ" },
  pa: { chats: "ਚੈਟ", updates: "ਅੱਪਡੇਟ", communities: "ਭਾਈਚਾਰੇ", calls: "ਕਾਲਾਂ", signOut: "ਸਾਈਨ ਆਉਟ", language: "ਭਾਸ਼ਾ", cancel: "ਰੱਦ ਕਰੋ", group: "ਗਰੁੱਪ", namaste: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ", chooseLanguage: "ਭਾਸ਼ਾ ਚੁਣੋ" },
  sa: { chats: "सम्भाषणानि", updates: "नवीकरणानि", communities: "समुदायाः", calls: "आह्वानानि", signOut: "निर्गच्छतु", language: "भाषा", cancel: "निरस्यताम्", group: "समूहः", namaste: "नमस्ते", chooseLanguage: "भाषां चिनुत" },
  sat: { chats: "ᱜᱟᱞᱚᱪ", updates: "ᱱᱟᱶᱟ", communities: "ᱥᱚᱢᱟᱡ", calls: "ᱠᱚᱞ", signOut: "ᱚᱰᱚᱠ", language: "ᱯᱟᱹᱨᱥᱤ", cancel: "ᱵᱟᱹᱛᱤᱞ", group: "ᱜᱩᱴ", namaste: "ᱡᱚᱦᱟᱨ", chooseLanguage: "ᱯᱟᱹᱨᱥᱤ ᱵᱟᱪᱷᱟᱣ" },
  sd: { chats: "چيٽ", updates: "اپڊيٽ", communities: "برادريون", calls: "ڪالون", signOut: "سائن آئوٽ", language: "ٻولي", cancel: "رد ڪريو", group: "گروپ", namaste: "سلام", chooseLanguage: "ٻولي چونڊيو" },
  ta: { chats: "அரட்டைகள்", updates: "புதுப்பிப்புகள்", communities: "சமூகங்கள்", calls: "அழைப்புகள்", signOut: "வெளியேறு", language: "மொழி", cancel: "ரத்துசெய்", group: "குழு", namaste: "வணக்கம்", chooseLanguage: "மொழியைத் தேர்ந்தெடுக்கவும்" },
  te: { chats: "చాట్‌లు", updates: "అప్‌డేట్‌లు", communities: "కమ్యూనిటీలు", calls: "కాల్స్", signOut: "సైన్ అవుట్", language: "భాష", cancel: "రద్దు", group: "గ్రూప్", namaste: "నమస్కారం", chooseLanguage: "భాషను ఎంచుకోండి" },
  ur: { chats: "چیٹس", updates: "اپ ڈیٹس", communities: "کمیونٹیز", calls: "کالز", signOut: "سائن آؤٹ", language: "زبان", cancel: "منسوخ", group: "گروپ", namaste: "آداب", chooseLanguage: "زبان منتخب کریں" },
  en: { chats: "Chats", updates: "Updates", communities: "Communities", calls: "Calls", signOut: "Sign out", language: "Language", cancel: "Cancel", group: "Group", namaste: "Hello", chooseLanguage: "Choose a language" }
};

export function translate(language: LanguageCode, key: TranslationKey): string {
  return translations[language]?.[key] ?? translations.en[key];
}
